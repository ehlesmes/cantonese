import type { StoryDetail, StoryToken } from "../../src/types/index.js";
import { hasCjk } from "./hbl-transform.js";

export interface CantoDictEntry {
  jp: string;
  gloss: string;
}

const PURE_CJK_RE = /^\p{Script=Han}+$/u;
const LOW_PRIORITY_GLOSS_RE =
  /^(?:CL:|variant of|old variant of|surname\b|a surname\b|Chinese surname\b|abbr\. for\b|used (?:as part of|in)\b)/i;

export const EXCLUDED_SBC_COMPOUNDS = new Set<string>([
  "間房",
  "人一",
  "新地",
  "好激",
  "俾我",
]);

export const EXTRA_CANTO_ENTRIES: Record<string, CantoDictEntry> = {
  响: { jp: "hoeng2", gloss: "at; in (colloquial variant of 喺)" },
  哞: { jp: "mou1", gloss: "moo (sound of a cow)" },
  噅: { jp: "fai1", gloss: "whinny; neigh" },
  擝: { jp: "mang1", gloss: "pull; tug" },
  斫: { jp: "zoek3", gloss: "chop; hack" },
  氊: { jp: "zin1", gloss: "felt; blanket" },
  綑: { jp: "kwan2", gloss: "bind; tie up" },
  "𢫏": { jp: "kam2", gloss: "cover; lid over" },
  食草: { jp: "sik6 cou2", gloss: "eat grass" },
  正喺度: { jp: "zing3 hai2 dou6", gloss: "in the middle of (doing)" },
  正要: { jp: "zing3 jiu3", gloss: "just about to" },
  好快樂: { jp: "hou2 faai3 lok6", gloss: "very happy" },
  睇吓: { jp: "tai2 haa5", gloss: "take a look" },
  遊吓: { jp: "jau4 haa5", gloss: "swim a bit" },
  試吓: { jp: "si3 haa5", gloss: "give it a try" },
  諗吓: { jp: "nam2 haa5", gloss: "think for a moment" },
  玩吓: { jp: "waan2 haa5", gloss: "play a bit" },
  行吓: { jp: "haang4 haa5", gloss: "walk around a bit" },
  食吓: { jp: "sik6 haa5", gloss: "eat a bit" },
  等吓: { jp: "dang2 haa5", gloss: "wait a moment" },
  望吓: { jp: "mong6 haa5", gloss: "take a glance" },
};

export function isPureCjk(text: string): boolean {
  return PURE_CJK_RE.test(text);
}

function stripRegisterTags(gloss: string): string {
  return gloss
    .replace(/\s*\[[^\]]+\]/g, "")
    .replace(/^\([^)]+\)\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanDictGloss(rawGlosses: string): string {
  const cleaned = rawGlosses
    .split("/")
    .map((g) => stripRegisterTags(g.trim()))
    .filter((g) => g.length > 0);
  const preferred = cleaned.find((g) => !LOW_PRIORITY_GLOSS_RE.test(g));
  return preferred ?? cleaned[0] ?? "";
}

function scoreCcCantoCandidate(
  trad: string,
  jp: string,
  gloss: string,
  preferredReadings?: Map<string, string>,
): number {
  let score = 0;
  if (!LOW_PRIORITY_GLOSS_RE.test(gloss)) score += 4;
  if (preferredReadings?.get(trad) === jp) score += 2;
  return score;
}

export function parseCcCantoLines(
  text: string,
  preferredReadings?: Map<string, string>,
): Map<string, CantoDictEntry> {
  const best = new Map<string, { entry: CantoDictEntry; score: number }>();
  const lineRe = /^(\S+)\s+\S+\s+\[[^\]]*\]\s+\{([^}]+)\}\s+\/(.+)\//;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const m = line.match(lineRe);
    if (!m?.[1] || !m[2] || !m[3]) continue;
    const trad = m[1];
    if (!isPureCjk(trad) || EXCLUDED_SBC_COMPOUNDS.has(trad)) continue;
    const jp = m[2].trim();
    const gloss = cleanDictGloss(m[3]);
    const score = scoreCcCantoCandidate(trad, jp, gloss, preferredReadings);
    const prev = best.get(trad);
    if (!prev || score > prev.score) {
      best.set(trad, { entry: { jp, gloss }, score });
    }
  }
  return new Map([...best.entries()].map(([k, v]) => [k, v.entry]));
}

export function parseCantoReadingsLines(text: string): Map<string, string> {
  const map = new Map<string, string>();
  const lineRe = /^(\S+)\s+\S+\s+\[[^\]]*\]\s+\{([^}]+)\}/;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const m = line.match(lineRe);
    if (!m?.[1] || !m[2]) continue;
    if ([...m[1]].length === 1 && isPureCjk(m[1]) && !map.has(m[1])) {
      map.set(m[1], m[2].trim());
    }
  }
  return map;
}

function recordHblToken(
  counts: Map<string, Map<string, number>>,
  tok: StoryToken,
): void {
  if (!tok.w || !tok.jp || !tok.e) return;
  if (!isPureCjk(tok.w) || EXCLUDED_SBC_COMPOUNDS.has(tok.w)) return;
  const pairKey = `${tok.jp}\t${tok.e}`;
  const wordCounts = counts.get(tok.w) ?? new Map<string, number>();
  wordCounts.set(pairKey, (wordCounts.get(pairKey) ?? 0) + 1);
  counts.set(tok.w, wordCounts);
}

function pickTopPair(pairCounts: Map<string, number>): CantoDictEntry {
  let bestPair = "";
  let bestCount = -1;
  for (const [pair, count] of pairCounts.entries()) {
    if (count > bestCount || (count === bestCount && pair < bestPair)) {
      bestPair = pair;
      bestCount = count;
    }
  }
  const [jp, gloss] = bestPair.split("\t");
  return { jp: jp!, gloss: gloss! };
}

export function buildHblWordDict(
  hblDetails: StoryDetail[],
): Map<string, CantoDictEntry> {
  const counts = new Map<string, Map<string, number>>();
  for (const story of hblDetails) {
    for (const s of story.sentences) {
      for (const tok of s.tokens) {
        recordHblToken(counts, tok);
      }
    }
  }
  const dict = new Map<string, CantoDictEntry>();
  for (const [word, pairCounts] of counts.entries()) {
    dict.set(word, pickTopPair(pairCounts));
  }
  return dict;
}

function matchLongestWord(
  chars: string[],
  start: number,
  runEnd: number,
  maxWordLen: number,
  dict: Map<string, CantoDictEntry>,
): { word: string; entry: CantoDictEntry } | null {
  const limit = Math.min(maxWordLen, runEnd - start);
  for (let len = limit; len >= 1; len -= 1) {
    const candidate = chars.slice(start, start + len).join("");
    const entry = dict.get(candidate);
    if (entry) return { word: candidate, entry };
  }
  return null;
}

function findRunEnd(chars: string[], start: number, wantCjk: boolean): number {
  let end = start + 1;
  while (end < chars.length && hasCjk(chars[end]!) === wantCjk) {
    end += 1;
  }
  return end;
}

export function tokenizeCantoneseSentence(
  text: string,
  dict: Map<string, CantoDictEntry>,
  charJp: Map<string, string>,
  maxWordLen: number = 6,
): StoryToken[] {
  const chars = [...text];
  const tokens: StoryToken[] = [];
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i]!;
    if (!hasCjk(ch)) {
      const end = findRunEnd(chars, i, false);
      const seg = chars.slice(i, end).join("").trim();
      if (seg) tokens.push({ c: seg, jp: "", e: "" });
      i = end;
      continue;
    }

    const cjkRunEnd = findRunEnd(chars, i, true);
    const matched = matchLongestWord(chars, i, cjkRunEnd, maxWordLen, dict);
    if (matched) {
      const { word, entry } = matched;
      const tok: StoryToken = { c: word, jp: entry.jp, e: entry.gloss };
      if (entry.gloss.length > 0) tok.w = word;
      tokens.push(tok);
      i += [...word].length;
    } else {
      tokens.push({ c: ch, jp: charJp.get(ch) ?? "", e: "" });
      i += 1;
    }
  }

  return tokens;
}
