import type {
  GrammarConcept,
  GrammarMatchRule,
  GrammarStoryExample,
  StoryDetail,
  StoryGrammarHit,
  StorySentence,
  StoryToken,
} from "../types/index.js";

const A_NOT_A_RE = /^([\p{Script=Han}])唔\1/u;

function getWordTokens(tokens: StoryToken[]): StoryToken[] {
  return tokens.filter((t) => t.w !== undefined);
}

function isSentenceFinalWord(
  wordIndex: number,
  totalWordTokens: number,
): boolean {
  return wordIndex === totalWordTokens - 1;
}

function matchesSuffixOrPattern(w: string, rule: GrammarMatchRule): boolean {
  const suffixHit =
    Boolean(rule.tokenSuffixes) &&
    w.length >= 2 &&
    rule.tokenSuffixes!.some((suffix) => w.endsWith(suffix));
  return suffixHit || Boolean(rule.aNotAPattern && A_NOT_A_RE.test(w));
}

function tokenMatchesRule(
  token: StoryToken,
  wordIndex: number,
  totalWordTokens: number,
  rule: GrammarMatchRule,
): boolean {
  const w = token.w!;
  if (rule.tokens?.includes(w)) return true;

  const isFinal = isSentenceFinalWord(wordIndex, totalWordTokens);
  if (isFinal && rule.sentenceFinalTokens?.includes(w)) return true;
  if (!isFinal && rule.nonFinalTokens?.includes(w)) return true;

  return matchesSuffixOrPattern(w, rule);
}

export function findSentenceConceptMatches(
  sentence: StorySentence,
  concept: GrammarConcept,
): string[] {
  if (!concept.matchRule) return [];
  const wordTokens = getWordTokens(sentence.tokens);
  const matched = new Set<string>();

  for (let i = 0; i < wordTokens.length; i++) {
    const tok = wordTokens[i]!;
    if (tokenMatchesRule(tok, i, wordTokens.length, concept.matchRule)) {
      matched.add(tok.w!);
    }
  }
  return [...matched];
}

export function detectGrammarInStory(
  story: StoryDetail,
  concepts: GrammarConcept[],
): StoryGrammarHit[] {
  const hits: StoryGrammarHit[] = [];

  for (const concept of concepts) {
    if (!concept.matchRule) continue;
    const matched = new Set<string>();
    for (const sentence of story.sentences) {
      for (const tok of findSentenceConceptMatches(sentence, concept)) {
        matched.add(tok);
      }
    }
    if (matched.size > 0) {
      hits.push({
        slug: concept.slug,
        title: concept.title,
        markers: concept.markers,
        shortHint: concept.shortHint,
        matchedTokens: [...matched].slice(0, 6),
      });
    }
  }
  return hits;
}

function buildSentenceJyutping(sentence: StorySentence): string {
  return sentence.tokens
    .map((t) => t.jp)
    .filter((jp) => jp.length > 0)
    .join(" ");
}

const REPEATED_CHAR_RE = /(.)\1{2,}/u;

function scoreExampleSentence(sentence: StorySentence): number {
  const len = sentence.c.length;
  const niceLen = len >= 5 && len <= 22 ? 0 : Math.abs(len - 12) + 20;
  const verifPenalty = sentence.verifTransl ? 0 : 100;
  const repeatPenalty = REPEATED_CHAR_RE.test(sentence.c) ? 80 : 0;
  return verifPenalty + repeatPenalty + niceLen;
}

export function extractConceptExamples(
  concept: GrammarConcept,
  stories: StoryDetail[],
  maxExamples: number = 4,
): GrammarStoryExample[] {
  if (!concept.matchRule) return [];

  const candidates: Array<{
    score: number;
    example: GrammarStoryExample;
  }> = [];

  for (const story of stories) {
    let bestForStory: { score: number; example: GrammarStoryExample } | null =
      null;
    for (const sentence of story.sentences) {
      const matchedTokens = findSentenceConceptMatches(sentence, concept);
      if (matchedTokens.length === 0) continue;
      const score = scoreExampleSentence(sentence) + story.level * 3;
      if (!bestForStory || score < bestForStory.score) {
        bestForStory = {
          score,
          example: {
            storyId: story.id,
            storyOrder: story.order,
            storyTitleC: story.titleC,
            storyTitleE: story.titleE,
            sent: sentence.sent,
            c: sentence.c,
            jp: buildSentenceJyutping(sentence),
            e: sentence.e,
            matchedTokens,
          },
        };
      }
    }
    if (bestForStory) candidates.push(bestForStory);
  }

  candidates.sort(
    (a, b) => a.score - b.score || a.example.storyOrder - b.example.storyOrder,
  );
  return candidates.slice(0, maxExamples).map((c) => c.example);
}

export function buildTokenToGrammarMap(
  concepts: GrammarConcept[],
): Record<string, { slug: string; title: string }> {
  const map: Record<string, { slug: string; title: string }> = {};
  for (const concept of concepts) {
    const rule = concept.matchRule;
    if (!rule) continue;
    const allTokens = [
      ...(rule.tokens ?? []),
      ...(rule.sentenceFinalTokens ?? []),
      ...(rule.nonFinalTokens ?? []),
    ];
    for (const token of allTokens) {
      if (!map[token]) {
        map[token] = { slug: concept.slug, title: concept.title };
      }
    }
  }
  return map;
}
