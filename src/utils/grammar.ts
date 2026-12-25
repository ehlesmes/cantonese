import type {
  CuratedExampleRef,
  GrammarConcept,
  GrammarGlossTokenRule,
  GrammarMatchRule,
  GrammarStoryExample,
  StoryDetail,
  StoryGrammarHit,
  StorySentence,
  StoryToken,
} from "../types/index.js";

const A_NOT_A_RE = /^([\p{Script=Han}])唔\1/u;
const HAN_CHAR_RE = /^\p{Script=Han}/u;
const REPEATED_CHAR_RE = /(.)\1{2,}/u;

function getWordTokens(tokens: StoryToken[]): StoryToken[] {
  return tokens.filter((t) => t.w !== undefined);
}

function isSentenceFinalWord(
  wordIndex: number,
  totalWordTokens: number,
): boolean {
  return wordIndex === totalWordTokens - 1;
}

function isSplitANotAMiddle(
  wordTokens: StoryToken[],
  wordIndex: number,
): boolean {
  if (wordIndex <= 0 || wordIndex >= wordTokens.length - 1) return false;
  if (wordTokens[wordIndex]!.w !== "唔") return false;
  const prev = wordTokens[wordIndex - 1]!.w!;
  const next = wordTokens[wordIndex + 1]!.w!;
  return HAN_CHAR_RE.test(prev) && prev[0] === next[0];
}

function isPartOfSplitANotA(
  wordTokens: StoryToken[],
  wordIndex: number,
): boolean {
  return (
    isSplitANotAMiddle(wordTokens, wordIndex) ||
    isSplitANotAMiddle(wordTokens, wordIndex + 1) ||
    isSplitANotAMiddle(wordTokens, wordIndex - 1)
  );
}

function matchesGlossRules(
  token: StoryToken,
  isFinal: boolean,
  rules: GrammarGlossTokenRule[] | undefined,
): boolean {
  if (!rules) return false;
  const w = token.w!;
  const gloss = token.e.toLowerCase();
  return rules.some((rule) => {
    if (rule.token !== w) return false;
    if (rule.sentenceFinalOnly && !isFinal) return false;
    return rule.glossIncludes.some((needle) =>
      gloss.includes(needle.toLowerCase()),
    );
  });
}

function matchesSuffixOrANotA(
  wordTokens: StoryToken[],
  wordIndex: number,
  rule: GrammarMatchRule,
): boolean {
  const w = wordTokens[wordIndex]!.w!;
  const suffixHit =
    Boolean(rule.tokenSuffixes) &&
    w.length >= 2 &&
    rule.tokenSuffixes!.some((suffix) => w.endsWith(suffix));
  if (suffixHit) return true;
  if (!rule.aNotAPattern) return false;
  return A_NOT_A_RE.test(w) || isPartOfSplitANotA(wordTokens, wordIndex);
}

function tokenMatchesRuleAt(
  wordTokens: StoryToken[],
  wordIndex: number,
  rule: GrammarMatchRule,
): boolean {
  const token = wordTokens[wordIndex]!;
  const w = token.w!;
  if (rule.excludeTokens?.includes(w)) return false;
  if (rule.tokens?.includes(w)) return true;

  const isFinal = isSentenceFinalWord(wordIndex, wordTokens.length);
  if (isFinal && rule.sentenceFinalTokens?.includes(w)) return true;
  if (!isFinal && rule.nonFinalTokens?.includes(w)) return true;
  if (matchesGlossRules(token, isFinal, rule.glossTokens)) return true;

  return matchesSuffixOrANotA(wordTokens, wordIndex, rule);
}

export function findSentenceConceptMatches(
  sentence: StorySentence,
  concept: GrammarConcept,
): string[] {
  const rule = concept.matchRule;
  if (!rule) return [];
  const wordTokens = getWordTokens(sentence.tokens);
  const matched = new Set<string>();

  for (let i = 0; i < wordTokens.length; i++) {
    if (rule.aNotAPattern && isSplitANotAMiddle(wordTokens, i)) {
      const combined = `${wordTokens[i - 1]!.w!}唔${wordTokens[i + 1]!.w!}`;
      matched.add(combined);
      continue;
    }
    if (
      rule.aNotAPattern &&
      (isSplitANotAMiddle(wordTokens, i + 1) ||
        isSplitANotAMiddle(wordTokens, i - 1))
    ) {
      continue;
    }
    if (tokenMatchesRuleAt(wordTokens, i, rule)) {
      matched.add(wordTokens[i]!.w!);
    }
  }
  return [...matched];
}

export function getSentenceTokenGrammarMatches(
  sentence: StorySentence,
  concepts: GrammarConcept[],
): Array<{ slug: string; title: string } | null> {
  const wordTokens = getWordTokens(sentence.tokens);
  const aNotAConcept = concepts.find((c) => c.matchRule?.aNotAPattern);
  let wordIndex = 0;

  return sentence.tokens.map((tok) => {
    if (tok.w === undefined) return null;
    const currentIdx = wordIndex++;

    if (aNotAConcept && isPartOfSplitANotA(wordTokens, currentIdx)) {
      return { slug: aNotAConcept.slug, title: aNotAConcept.title };
    }

    for (const concept of concepts) {
      if (
        concept.matchRule &&
        tokenMatchesRuleAt(wordTokens, currentIdx, concept.matchRule)
      ) {
        return { slug: concept.slug, title: concept.title };
      }
    }
    return null;
  });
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

export function buildSentenceJyutping(sentence: StorySentence): string {
  return sentence.tokens
    .map((t) => t.jp)
    .filter((jp) => jp.length > 0)
    .join(" ");
}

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

export function buildCuratedConceptExamples(
  refs: CuratedExampleRef[],
  storiesById: Map<string, StoryDetail>,
): GrammarStoryExample[] {
  const results: GrammarStoryExample[] = [];
  for (const ref of refs) {
    const story = storiesById.get(ref.storyId);
    const sentence = story?.sentences.find((s) => s.sent === ref.sent);
    if (!story || !sentence) continue;
    results.push({
      storyId: story.id,
      storyOrder: story.order,
      storyTitleC: story.titleC,
      storyTitleE: story.titleE,
      sent: sentence.sent,
      c: sentence.c,
      jp: buildSentenceJyutping(sentence),
      e: sentence.e,
      matchedTokens: ref.tokens,
    });
  }
  return results;
}
