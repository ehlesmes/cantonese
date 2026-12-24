import type {
  StoryDetail,
  StoryIndexItem,
  StorySentence,
  StoryToken,
  VocabDataset,
} from "../../src/types/index.js";
import {
  buildSpokenRankMap,
  buildVocabDataset,
  collectWordStats,
  computeBlendScore,
  normalizeSpokenVariant,
  type SpokenRefItem,
} from "./hbl-vocab.js";

export {
  buildSpokenRankMap,
  computeBlendScore,
  normalizeSpokenVariant,
  type SpokenRefItem,
};

export type ColumnarJson = Record<string, Record<string, unknown> | unknown[]>;

export interface RawBook {
  id: string;
  lvl: number;
  title_C: string;
  title_E: string;
  adult: boolean;
  verif_transl: boolean;
  has_swc: boolean;
  hbl_url: string;
  attribs: string;
}

export interface RawSent {
  id: string;
  pg: number;
  sent: number;
  C: string;
  E: string;
  verif_transl: boolean;
}

export interface RawMand {
  id: string;
  pg: number;
  sent: number;
  C: string;
}

export interface RawGloss {
  id: string;
  pg: number;
  sent: number;
  glo: number;
  C: string;
  E: string;
}

export interface RawChar {
  id: string;
  pg: number;
  sent: number;
  char: number;
  C: string;
  jyutping: string;
}

export interface HblRawInputs {
  books: RawBook[];
  sents: RawSent[];
  mand: RawMand[];
  glosses: RawGloss[];
  chars: RawChar[];
  spokenRef: SpokenRefItem[];
}

export interface HblDatasetOutput {
  storiesIndex: StoryIndexItem[];
  storiesById: Record<string, StoryDetail>;
  vocab: VocabDataset;
}

const CJK_RE = /\p{Script=Han}/u;

export function hasCjk(text: string): boolean {
  return CJK_RE.test(text);
}

export function parseColumnarRows<T>(data: ColumnarJson): T[] {
  const keys = Object.keys(data);
  if (keys.length === 0) return [];
  const firstCol = data[keys[0]!];
  if (!firstCol) return [];

  const isArray = Array.isArray(firstCol);
  const indices = isArray
    ? firstCol.map((_, i) => i)
    : Object.keys(firstCol as Record<string, unknown>);

  return indices.map((idx) => {
    const row: Record<string, unknown> = {};
    for (const key of keys) {
      const col = data[key];
      row[key] = Array.isArray(col)
        ? col[idx as number]
        : (col as Record<string, unknown>)[String(idx)];
    }
    return row as T;
  });
}

function findNextMatchingChar(
  chars: RawChar[],
  target: string,
  startIdx: number,
): number {
  let cjkSkipped = 0;
  for (let i = startIdx; i < chars.length; i++) {
    const c = chars[i]!.C;
    if (c === target) return i;
    if (hasCjk(c)) {
      cjkSkipped++;
      if (cjkSkipped >= 6) return -1;
    }
  }
  return -1;
}

export function alignTokensWithJyutping(
  glosses: RawGloss[],
  chars: RawChar[],
): StoryToken[] {
  const sortedGlosses = [...glosses].sort((a, b) => a.glo - b.glo);
  const sortedChars = [...chars].sort((a, b) => a.char - b.char);

  let charIdx = 0;
  const tokens: StoryToken[] = [];

  for (const g of sortedGlosses) {
    const text = g.C.trim();
    const gloss = g.E.trim();
    if (!text) continue;

    const jps: string[] = [];
    for (const ch of text) {
      if (!hasCjk(ch)) continue;
      const found = findNextMatchingChar(sortedChars, ch, charIdx);
      if (found >= 0) {
        const jp = sortedChars[found]!.jyutping.trim();
        if (jp) jps.push(jp);
        charIdx = found + 1;
      }
    }

    const token: StoryToken = { c: text, jp: jps.join(" "), e: gloss };
    if (hasCjk(text) && gloss.length > 0) {
      token.w = text;
    }
    tokens.push(token);
  }

  return tokens;
}

function pickNextBookIndex(
  remaining: RawBook[],
  bookWords: Map<string, Set<string>>,
  seen: Set<string>,
): number {
  let bestIdx = 0;
  let bestUnseen = Infinity;
  let bestTotal = Infinity;

  for (let i = 0; i < remaining.length; i++) {
    const words = bookWords.get(remaining[i]!.id) ?? new Set<string>();
    let unseen = 0;
    for (const w of words) {
      if (!seen.has(w)) unseen++;
    }
    if (
      unseen < bestUnseen ||
      (unseen === bestUnseen && words.size < bestTotal)
    ) {
      bestUnseen = unseen;
      bestTotal = words.size;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function orderBooksGreedy(
  books: RawBook[],
  bookWords: Map<string, Set<string>>,
): RawBook[] {
  const byLevel = new Map<number, RawBook[]>();
  for (const b of books) {
    const list = byLevel.get(b.lvl) ?? [];
    list.push(b);
    byLevel.set(b.lvl, list);
  }

  const ordered: RawBook[] = [];
  const seen = new Set<string>();
  const levels = [...byLevel.keys()].sort((a, b) => a - b);

  for (const lvl of levels) {
    const remaining = [...byLevel.get(lvl)!].sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    while (remaining.length > 0) {
      const bestIdx = pickNextBookIndex(remaining, bookWords, seen);
      const picked = remaining.splice(bestIdx, 1)[0]!;
      ordered.push(picked);
      for (const w of bookWords.get(picked.id) ?? []) {
        seen.add(w);
      }
    }
  }
  return ordered;
}

function groupByKey<T>(
  items: T[],
  getKey: (item: T) => string,
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    const list = map.get(key);
    if (list) {
      list.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return map;
}

function buildBookSentences(inputs: HblRawInputs): {
  sentencesByBook: Map<string, StorySentence[]>;
  wordsByBook: Map<string, Set<string>>;
} {
  const sentsByBook = groupByKey(inputs.sents, (s) => s.id);
  const mandByKey = new Map<string, string>();
  for (const m of inputs.mand) {
    mandByKey.set(`${m.id}:${m.pg}:${m.sent}`, m.C);
  }
  const glossesByKey = groupByKey(
    inputs.glosses,
    (g) => `${g.id}:${g.pg}:${g.sent}`,
  );
  const charsByKey = groupByKey(
    inputs.chars,
    (c) => `${c.id}:${c.pg}:${c.sent}`,
  );

  const sentencesByBook = new Map<string, StorySentence[]>();
  const wordsByBook = new Map<string, Set<string>>();

  for (const book of inputs.books) {
    const rawSents = [...(sentsByBook.get(book.id) ?? [])].sort(
      (a, b) => a.sent - b.sent,
    );
    const wordSet = new Set<string>();
    const builtSents: StorySentence[] = [];

    for (const s of rawSents) {
      const key = `${s.id}:${s.pg}:${s.sent}`;
      const tokens = alignTokensWithJyutping(
        glossesByKey.get(key) ?? [],
        charsByKey.get(key) ?? [],
      );
      for (const t of tokens) {
        if (t.w) wordSet.add(t.w);
      }
      const swc = mandByKey.get(key);
      const sentence: StorySentence = {
        sent: s.sent,
        pg: s.pg,
        c: s.C,
        e: s.E,
        verifTransl: Boolean(s.verif_transl),
        tokens,
      };
      if (swc) sentence.swc = swc;
      builtSents.push(sentence);
    }

    sentencesByBook.set(book.id, builtSents);
    wordsByBook.set(book.id, wordSet);
  }

  return { sentencesByBook, wordsByBook };
}

export function buildHblDataset(
  inputs: HblRawInputs,
  coreLimit: number = 1000,
): HblDatasetOutput {
  const { sentencesByBook, wordsByBook } = buildBookSentences(inputs);
  const orderedBooks = orderBooksGreedy(inputs.books, wordsByBook);
  const accMap = collectWordStats(
    orderedBooks.map((b) => b.id),
    sentencesByBook,
  );
  const vocab = buildVocabDataset(accMap, inputs.spokenRef, coreLimit);
  const coreSet = new Set(vocab.words.filter((w) => w.isCore).map((w) => w.id));

  const storiesIndex: StoryIndexItem[] = [];
  const storiesById: Record<string, StoryDetail> = {};

  orderedBooks.forEach((book, idx) => {
    const order = idx + 1;
    const sentences = sentencesByBook.get(book.id)!;
    const wordIds = [...wordsByBook.get(book.id)!];
    const top1000Ids = wordIds.filter((w) => coreSet.has(w));

    storiesIndex.push({
      id: book.id,
      order,
      level: book.lvl,
      titleC: book.title_C,
      titleE: book.title_E,
      adult: Boolean(book.adult),
      verifTransl: Boolean(book.verif_transl),
      hasSwc: Boolean(book.has_swc),
      sentenceCount: sentences.length,
      wordIds,
      top1000Ids,
      hblUrl: book.hbl_url,
      attribs: book.attribs,
    });

    storiesById[book.id] = {
      id: book.id,
      order,
      level: book.lvl,
      titleC: book.title_C,
      titleE: book.title_E,
      adult: Boolean(book.adult),
      verifTransl: Boolean(book.verif_transl),
      hasSwc: Boolean(book.has_swc),
      hblUrl: book.hbl_url,
      attribs: book.attribs,
      top1000Ids,
      sentences,
    };
  });

  return { storiesIndex, storiesById, vocab };
}
