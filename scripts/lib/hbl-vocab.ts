import type {
  StorySentence,
  VocabDataset,
  VocabEntry,
  VocabExample,
} from "../../src/types/index.js";

export interface SpokenRefItem {
  rank: number;
  char: string;
}

export interface WordAccumulator {
  books: Set<string>;
  freq: number;
  glossCounts: Map<string, number>;
  jpCounts: Map<string, number>;
  examples: VocabExample[];
}

export function normalizeSpokenVariant(word: string): string {
  return word.replaceAll("揾", "搵").replaceAll("噉", "咁");
}

function addCount(map: Map<string, number>, key: string): void {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + 1);
}

function topKey(map: Map<string, number>): string {
  let best = "";
  let bestCount = -1;
  for (const [k, count] of map.entries()) {
    if (count > bestCount || (count === bestCount && k < best)) {
      best = k;
      bestCount = count;
    }
  }
  return best;
}

function topAltKeys(
  map: Map<string, number>,
  primary: string,
  limit: number,
): string[] {
  return [...map.entries()]
    .filter(([k]) => k !== primary)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([k]) => k);
}

export function buildSpokenRankMap(
  spokenRef: SpokenRefItem[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of spokenRef) {
    const key = normalizeSpokenVariant(item.char.trim());
    if (key && !map.has(key)) {
      map.set(key, item.rank);
    }
  }
  return map;
}

export function computeBlendScore(
  storySpread: number,
  maxSpread: number,
  spokenRank: number | undefined,
): number {
  const spreadScore = maxSpread > 0 ? storySpread / maxSpread : 0;
  const refScore =
    spokenRank !== undefined && spokenRank >= 1 && spokenRank <= 1000
      ? (1001 - spokenRank) / 1000
      : 0;
  return 0.65 * spreadScore + 0.35 * refScore;
}

export function selectBestExamples(
  examples: VocabExample[],
  maxCount: number = 3,
): VocabExample[] {
  const sorted = [...examples].sort((a, b) => {
    const aNice = a.c.length >= 4 && a.c.length <= 28 ? 0 : 1;
    const bNice = b.c.length >= 4 && b.c.length <= 28 ? 0 : 1;
    if (aNice !== bNice) return aNice - bNice;
    if (a.storyOrder !== b.storyOrder) return a.storyOrder - b.storyOrder;
    return a.c.length - b.c.length;
  });

  const picked: VocabExample[] = [];
  const usedStories = new Set<string>();
  for (const ex of sorted) {
    if (usedStories.has(ex.storyId)) continue;
    usedStories.add(ex.storyId);
    picked.push(ex);
    if (picked.length >= maxCount) break;
  }
  return picked;
}

export function collectWordStats(
  orderedBookIds: string[],
  sentencesByBook: Map<string, StorySentence[]>,
): Map<string, WordAccumulator> {
  const accMap = new Map<string, WordAccumulator>();

  orderedBookIds.forEach((bookId, idx) => {
    const storyOrder = idx + 1;
    const sentences = sentencesByBook.get(bookId)!;
    for (const s of sentences) {
      const sentJp = s.tokens
        .map((t) => t.jp)
        .filter(Boolean)
        .join(" ");
      for (const tok of s.tokens) {
        if (!tok.w) continue;
        let acc = accMap.get(tok.w);
        if (!acc) {
          acc = {
            books: new Set<string>(),
            freq: 0,
            glossCounts: new Map<string, number>(),
            jpCounts: new Map<string, number>(),
            examples: [],
          };
          accMap.set(tok.w, acc);
        }
        acc.books.add(bookId);
        acc.freq += 1;
        addCount(acc.glossCounts, tok.e);
        addCount(acc.jpCounts, tok.jp);
        acc.examples.push({
          storyId: bookId,
          storyOrder,
          sent: s.sent,
          c: s.c,
          jp: sentJp,
          e: s.e,
        });
      }
    }
  });

  return accMap;
}

export function buildVocabDataset(
  accMap: Map<string, WordAccumulator>,
  spokenRef: SpokenRefItem[],
  coreLimit: number,
): VocabDataset {
  const spokenRankMap = buildSpokenRankMap(spokenRef);
  let maxSpread = 0;
  for (const acc of accMap.values()) {
    if (acc.books.size > maxSpread) maxSpread = acc.books.size;
  }

  const scored = [...accMap.entries()].map(([id, acc]) => {
    const rank =
      spokenRankMap.get(id) ?? spokenRankMap.get(normalizeSpokenVariant(id));
    return {
      id,
      acc,
      score: computeBlendScore(acc.books.size, maxSpread, rank),
    };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score || b.acc.freq - a.acc.freq || a.id.localeCompare(b.id),
  );

  const words: VocabEntry[] = scored.map(({ id, acc }, index) => {
    const rank = index + 1;
    const isCore = rank <= coreLimit;
    const gloss = topKey(acc.glossCounts);
    return {
      id,
      rank,
      isCore,
      jp: topKey(acc.jpCounts),
      gloss,
      altGlosses: topAltKeys(acc.glossCounts, gloss, 3),
      storyCount: acc.books.size,
      examples: selectBestExamples(acc.examples, isCore ? 3 : 1),
    };
  });

  return {
    coreCount: Math.min(coreLimit, words.length),
    totalCount: words.length,
    words,
  };
}
