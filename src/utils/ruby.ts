import type { StoryToken } from "../types/index.js";

export interface RubySegment {
  base: string;
  rt: string;
}

export interface IndexedStoryToken {
  token: StoryToken;
  index: number;
}

const CJK_CHAR_RE = /\p{Script=Han}/u;
const LEADING_PUNCT_RE = /^[「『（《“‘([]+$/;
const TRAILING_PUNCT_RE =
  /^[,.;:!?，。？！、：；」』）》”’…⋯·・—─－︰﹑﹔﹕﹗～-]+$/;

/**
 * Pairs each Chinese character in a word token with its corresponding Jyutping
 * syllable so every syllable renders centered directly above its exact character.
 */
export function pairRubySegments(c: string, jp: string): RubySegment[] {
  const chars = [...c];
  const syls = jp.trim().split(/\s+/).filter(Boolean);
  if (syls.length === 0) {
    return [{ base: c, rt: "" }];
  }
  if (chars.length === syls.length) {
    return chars.map((ch, idx) => ({ base: ch, rt: syls[idx]! }));
  }

  const cjkCount = chars.filter((ch) => CJK_CHAR_RE.test(ch)).length;
  if (cjkCount === syls.length) {
    let sylIdx = 0;
    return chars.map((ch) => ({
      base: ch,
      rt: CJK_CHAR_RE.test(ch) ? syls[sylIdx++]! : "",
    }));
  }

  return [{ base: c, rt: syls.join(" ") }];
}

function isPurePunct(token: StoryToken): boolean {
  return !token.w && !token.jp;
}

/**
 * Groups opening/closing punctuation with adjacent word tokens into unbreakable
 * clusters so commas, periods, and quotation marks never orphan on line wraps.
 */
export function groupSentenceTokens(
  tokens: StoryToken[],
): IndexedStoryToken[][] {
  const clusters: IndexedStoryToken[][] = [];
  let pendingLeading: IndexedStoryToken[] = [];

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    const item: IndexedStoryToken = { token, index };
    const text = token.c.trim();

    if (isPurePunct(token) && LEADING_PUNCT_RE.test(text)) {
      pendingLeading.push(item);
      continue;
    }

    if (
      isPurePunct(token) &&
      TRAILING_PUNCT_RE.test(text) &&
      pendingLeading.length === 0 &&
      clusters.length > 0
    ) {
      clusters[clusters.length - 1]!.push(item);
      continue;
    }

    clusters.push([...pendingLeading, item]);
    pendingLeading = [];
  }

  if (pendingLeading.length > 0) {
    clusters.push(pendingLeading);
  }

  return clusters;
}
