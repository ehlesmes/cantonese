import { describe, expect, it } from "vitest";
import type { GrammarConcept, StoryDetail } from "../types/index.js";
import {
  buildTokenToGrammarMap,
  detectGrammarInStory,
  extractConceptExamples,
  findSentenceConceptMatches,
} from "./grammar.js";

const concepts: GrammarConcept[] = [
  {
    slug: "foundational",
    order: 1,
    category: "foundations",
    title: "Foundational Guide",
    markers: ["SVO"],
    shortHint: "No match rule.",
    pattern: "S + V + O",
    explanation: ["Overview."],
    externalLinks: [],
  },
  {
    slug: "yes-no",
    order: 2,
    category: "verbs-questions",
    title: "Yes-No Questions",
    markers: ["係唔係"],
    shortHint: "X-唔-X questions.",
    pattern: "V + 唔 + V",
    explanation: ["Repeat verb."],
    matchRule: {
      tokens: ["係唔係"],
      sentenceFinalTokens: ["未"],
      aNotAPattern: true,
    },
    externalLinks: [],
  },
  {
    slug: "ge-mod",
    order: 3,
    category: "nouns-connectors",
    title: "Modifier 嘅",
    markers: ["嘅"],
    shortHint: "Mid-sentence 嘅.",
    pattern: "A + 嘅 + B",
    explanation: ["Possessive."],
    matchRule: {
      nonFinalTokens: ["嘅"],
    },
    externalLinks: [],
  },
  {
    slug: "aspect-zo",
    order: 4,
    category: "location-aspect",
    title: "Completed 咗",
    markers: ["咗"],
    shortHint: "Verb + 咗.",
    pattern: "V + 咗",
    explanation: ["Completed."],
    matchRule: {
      tokens: ["咗"],
      tokenSuffixes: ["咗"],
    },
    externalLinks: [],
  },
  {
    slug: "duplicate-marker",
    order: 5,
    category: "particles",
    title: "Duplicate Marker Test",
    markers: ["係唔係"],
    shortHint: "Shares token to test first-wins mapping.",
    pattern: "X",
    explanation: ["Test."],
    matchRule: {
      tokens: ["係唔係"],
      sentenceFinalTokens: ["嘅"],
    },
    externalLinks: [],
  },
];

const stories: StoryDetail[] = [
  {
    id: "00001",
    order: 1,
    level: 1,
    titleC: "故事一",
    titleE: "Story 1",
    adult: false,
    verifTransl: true,
    hasSwc: false,
    hblUrl: "",
    attribs: "",
    top1000Ids: [],
    sentences: [
      {
        sent: 1,
        pg: 1,
        c: "你去唔去我嘅屋企？",
        e: "Are you going to my house?",
        verifTransl: true,
        tokens: [
          { c: "你", jp: "nei5", e: "you", w: "你" },
          { c: "去唔去", jp: "heoi3 m4 heoi3", e: "go or not", w: "去唔去" },
          { c: "我", jp: "ngo5", e: "I", w: "我" },
          { c: "嘅", jp: "ge3", e: "'s", w: "嘅" },
          { c: "屋企", jp: "uk1 kei2", e: "home", w: "屋企" },
          { c: "？", jp: "", e: "" },
        ],
      },
      {
        sent: 2,
        pg: 1,
        c: "佢食咗飯未？",
        e: "Has he eaten yet?",
        verifTransl: true,
        tokens: [
          { c: "佢", jp: "keoi5", e: "he", w: "佢" },
          { c: "食咗", jp: "sik6 zo2", e: "ate", w: "食咗" },
          { c: "飯", jp: "faan6", e: "rice", w: "飯" },
          { c: "未", jp: "mei6", e: "yet", w: "未" },
          { c: "？", jp: "", e: "" },
        ],
      },
    ],
  },
  {
    id: "00002",
    order: 2,
    level: 2,
    titleC: "故事二",
    titleE: "Story 2",
    adult: false,
    verifTransl: false,
    hasSwc: false,
    hblUrl: "",
    attribs: "",
    top1000Ids: [],
    sentences: [
      {
        sent: 1,
        pg: 1,
        c: "短",
        e: "Short unverified",
        verifTransl: false,
        tokens: [{ c: "係唔係", jp: "hai6 m4 hai6", e: "is it", w: "係唔係" }],
      },
      {
        sent: 2,
        pg: 1,
        c: "呢句係好長好長係唔係呢？",
        e: "Longer sentence",
        verifTransl: true,
        tokens: [
          { c: "呢句", jp: "ni1 geoi3", e: "this sentence", w: "呢句" },
          { c: "係唔係", jp: "hai6 m4 hai6", e: "is it", w: "係唔係" },
          { c: "呢", jp: "ne1", e: "particle", w: "呢" },
        ],
      },
    ],
  },
];

describe("grammar utilities", () => {
  it("matches tokens, sentence-final/non-final positions, suffixes, and A-not-A patterns", () => {
    const s1 = stories[0]!.sentences[0]!;
    const s2 = stories[0]!.sentences[1]!;

    expect(findSentenceConceptMatches(s1, concepts[0]!)).toEqual([]);
    expect(findSentenceConceptMatches(s1, concepts[1]!)).toEqual(["去唔去"]);
    expect(findSentenceConceptMatches(s2, concepts[1]!)).toEqual(["未"]);
    expect(findSentenceConceptMatches(s1, concepts[2]!)).toEqual(["嘅"]);
    expect(findSentenceConceptMatches(s2, concepts[3]!)).toEqual(["食咗"]);

    // Sentence-final 嘅 should not match nonFinalTokens rule
    const finalGe = {
      sent: 3,
      pg: 1,
      c: "係我嘅。",
      e: "It is mine.",
      verifTransl: true,
      tokens: [
        { c: "係", jp: "hai6", e: "be", w: "係" },
        { c: "我", jp: "ngo5", e: "I", w: "我" },
        { c: "嘅", jp: "ge3", e: "particle", w: "嘅" },
      ],
    };
    expect(findSentenceConceptMatches(finalGe, concepts[2]!)).toEqual([]);
  });

  it("detects grammar hits in a story and extracts best verified examples across stories", () => {
    const hits = detectGrammarInStory(stories[0]!, concepts);
    expect(hits.map((h) => h.slug)).toEqual(["yes-no", "ge-mod", "aspect-zo"]);
    expect(hits[0]!.matchedTokens).toEqual(["去唔去", "未"]);

    expect(extractConceptExamples(concepts[0]!, stories)).toEqual([]);

    const yesNoExamples = extractConceptExamples(concepts[1]!, stories, 2);
    expect(yesNoExamples).toHaveLength(2);
    // Verified level 1 story ranks before level 2 story, and verified sent 2 beats unverified sent 1 in story 2
    expect(yesNoExamples[0]!.storyId).toBe("00001");
    expect(yesNoExamples[0]!.jp).toBe("nei5 heoi3 m4 heoi3 ngo5 ge3 uk1 kei2");
    expect(yesNoExamples[1]!.storyId).toBe("00002");
    expect(yesNoExamples[1]!.sent).toBe(2);

    // Non-matching sentence & non-matching story are skipped cleanly
    const plainStory: StoryDetail = {
      ...stories[0]!,
      id: "00004",
      order: 4,
      sentences: [
        {
          sent: 1,
          pg: 1,
          c: "早晨！",
          e: "Good morning!",
          verifTransl: true,
          tokens: [{ c: "早晨", jp: "zou2 san4", e: "morning", w: "早晨" }],
        },
      ],
    };
    const repeatedStory: StoryDetail = {
      ...stories[0]!,
      id: "00005",
      order: 0,
      sentences: [
        {
          sent: 1,
          pg: 1,
          c: "啦啦啦係唔係？",
          e: "La la la is it?",
          verifTransl: true,
          tokens: [
            { c: "係唔係", jp: "hai6 m4 hai6", e: "is it", w: "係唔係" },
          ],
        },
        {
          sent: 2,
          pg: 1,
          c: "早晨！",
          e: "Good morning!",
          verifTransl: true,
          tokens: [{ c: "早晨", jp: "zou2 san4", e: "morning", w: "早晨" }],
        },
      ],
    };
    const filteredExamples = extractConceptExamples(
      concepts[1]!,
      [plainStory, repeatedStory, stories[0]!],
      2,
    );
    expect(filteredExamples.map((ex) => ex.storyId)).toEqual([
      "00001",
      "00005",
    ]);

    // Same score tie-break by storyOrder
    const clonedStory: StoryDetail = {
      ...stories[0]!,
      id: "00003",
      order: 0,
    };
    const tieExamples = extractConceptExamples(
      concepts[1]!,
      [stories[0]!, clonedStory],
      2,
    );
    expect(tieExamples[0]!.storyId).toBe("00003");
  });

  it("builds a first-wins token-to-grammar lookup map", () => {
    const map = buildTokenToGrammarMap(concepts);
    expect(map["係唔係"]).toEqual({
      slug: "yes-no",
      title: "Yes-No Questions",
    });
    expect(map["未"]?.slug).toBe("yes-no");
    expect(map["嘅"]?.slug).toBe("ge-mod");
    expect(map["咗"]?.slug).toBe("aspect-zo");
  });
});
