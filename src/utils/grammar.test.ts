import { describe, expect, it } from "vitest";
import type { GrammarConcept, StoryDetail } from "../types/index.js";
import {
  buildCuratedConceptExamples,
  detectGrammarInStory,
  extractConceptExamples,
  findSentenceConceptMatches,
  getSentenceTokenGrammarMatches,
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
    slug: "negation",
    order: 2,
    category: "verbs-questions",
    title: "Negation 唔",
    markers: ["唔"],
    shortHint: "Negation.",
    pattern: "唔 + V",
    explanation: ["Negate."],
    matchRule: { tokens: ["唔"] },
    externalLinks: [],
  },
  {
    slug: "yes-no",
    order: 3,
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
    slug: "demo",
    order: 4,
    category: "nouns-connectors",
    title: "Demonstratives",
    markers: ["呢"],
    shortHint: "This.",
    pattern: "呢 + CL",
    explanation: ["Near demonstrative."],
    matchRule: {
      glossTokens: [{ token: "呢", glossIncludes: ["this"] }],
    },
    externalLinks: [],
  },
  {
    slug: "ge-mod",
    order: 5,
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
    order: 6,
    category: "location-aspect",
    title: "Completed 咗",
    markers: ["咗"],
    shortHint: "Verb + 咗.",
    pattern: "V + 咗",
    explanation: ["Completed."],
    matchRule: {
      tokens: ["咗"],
      tokenSuffixes: ["咗"],
      excludeTokens: ["除咗"],
    },
    externalLinks: [],
  },
  {
    slug: "sfp-ne-ge",
    order: 7,
    category: "particles",
    title: "Sentence-Final Particles",
    markers: ["嘅", "呢"],
    shortHint: "Final particles.",
    pattern: "... 嘅 / 呢",
    explanation: ["SFP."],
    matchRule: {
      sentenceFinalTokens: ["嘅"],
      glossTokens: [
        { token: "呢", glossIncludes: ["(particle)"], sentenceFinalOnly: true },
      ],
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
        c: "除咗佢食咗飯未？",
        e: "Except has he eaten yet?",
        verifTransl: true,
        tokens: [
          { c: "除咗", jp: "ceoi4 zo2", e: "except", w: "除咗" },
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
          { c: "呢", jp: "ne1", e: "(particle)", w: "呢" },
        ],
      },
    ],
  },
];

describe("grammar utilities", () => {
  it("matches tokens, exclusions, gloss filters, positions, suffixes, and single/split A-not-A", () => {
    const s1 = stories[0]!.sentences[0]!;
    const s2 = stories[0]!.sentences[1]!;

    expect(findSentenceConceptMatches(s1, concepts[0]!)).toEqual([]);
    expect(findSentenceConceptMatches(s1, concepts[2]!)).toEqual(["去唔去"]);
    expect(findSentenceConceptMatches(s2, concepts[2]!)).toEqual(["未"]);
    expect(findSentenceConceptMatches(s1, concepts[4]!)).toEqual(["嘅"]);
    // 除咗 is excluded while 食咗 matches via suffix
    expect(findSentenceConceptMatches(s2, concepts[5]!)).toEqual(["食咗"]);

    // Split 3-token A + 唔 + A (知 唔 知道) + mid-sentence gloss filter vs final gloss filter
    const splitAndGlossSentence = {
      sent: 3,
      pg: 1,
      c: "呢個你知唔知道呢？",
      e: "Do you know this one?",
      verifTransl: true,
      tokens: [
        { c: "呢", jp: "ni1", e: "this", w: "呢" },
        { c: "知", jp: "zi1", e: "know", w: "知" },
        { c: "唔", jp: "m4", e: "not", w: "唔" },
        { c: "知道", jp: "zi1 dou3", e: "know", w: "知道" },
        { c: "呢", jp: "ne1", e: "(particle)", w: "呢" },
        { c: "？", jp: "", e: "" },
      ],
    };

    expect(
      findSentenceConceptMatches(splitAndGlossSentence, concepts[2]!),
    ).toEqual(["知唔知道"]);
    expect(
      findSentenceConceptMatches(splitAndGlossSentence, concepts[3]!),
    ).toEqual(["呢"]);
    expect(
      findSentenceConceptMatches(splitAndGlossSentence, concepts[6]!),
    ).toEqual(["呢"]);

    // Mid-sentence (particle) 呢 does not satisfy sentenceFinalOnly rule
    const midParticleNe = {
      sent: 4,
      pg: 1,
      c: "呢個我唔去嘅。",
      e: "I am not going.",
      verifTransl: true,
      tokens: [
        { c: "呢", jp: "ne1", e: "(particle)", w: "呢" },
        { c: "我", jp: "ngo5", e: "I", w: "我" },
        { c: "唔", jp: "m4", e: "not", w: "唔" },
        { c: "去", jp: "heoi3", e: "go", w: "去" },
        { c: "嘅", jp: "ge3", e: "(particle)", w: "嘅" },
      ],
    };
    expect(findSentenceConceptMatches(midParticleNe, concepts[6]!)).toEqual([
      "嘅",
    ]);
    expect(findSentenceConceptMatches(midParticleNe, concepts[4]!)).toEqual([]);
  });

  it("maps each token occurrence to its context-appropriate grammar concept", () => {
    const sentence = {
      sent: 5,
      pg: 1,
      c: "呢個知唔知道我嘅係佢嘅呢？",
      e: "Do you know this is theirs?",
      verifTransl: true,
      tokens: [
        { c: "呢", jp: "ni1", e: "this", w: "呢" },
        { c: "知", jp: "zi1", e: "know", w: "知" },
        { c: "唔", jp: "m4", e: "not", w: "唔" },
        { c: "知道", jp: "zi1 dou3", e: "know", w: "知道" },
        { c: "我", jp: "ngo5", e: "I", w: "我" },
        { c: "嘅", jp: "ge3", e: "'s", w: "嘅" },
        { c: "呢", jp: "ne1", e: "(particle)", w: "呢" },
        { c: "？", jp: "", e: "" },
      ],
    };

    const slugs = getSentenceTokenGrammarMatches(sentence, concepts).map(
      (m) => m?.slug ?? null,
    );
    expect(slugs).toEqual([
      "demo",
      "yes-no",
      "yes-no",
      "yes-no",
      null,
      "ge-mod",
      "sfp-ne-ge",
      null,
    ]);

    // Plain negation 唔 (not split A-not-A) still maps to negation
    const negSentence = {
      sent: 6,
      pg: 1,
      c: "唔去。",
      e: "Not going.",
      verifTransl: true,
      tokens: [
        { c: "唔", jp: "m4", e: "not", w: "唔" },
        { c: "去", jp: "heoi3", e: "go", w: "去" },
      ],
    };
    expect(
      getSentenceTokenGrammarMatches(negSentence, concepts).map(
        (m) => m?.slug ?? null,
      ),
    ).toEqual(["negation", null]);
  });

  it("detects grammar hits, extracts ranked examples, and builds curated examples", () => {
    const hits = detectGrammarInStory(stories[0]!, concepts);
    expect(hits.map((h) => h.slug)).toEqual(["yes-no", "ge-mod", "aspect-zo"]);
    expect(hits[0]!.matchedTokens).toEqual(["去唔去", "未"]);

    expect(extractConceptExamples(concepts[0]!, stories)).toEqual([]);

    const yesNoExamples = extractConceptExamples(concepts[2]!, stories, 2);
    expect(yesNoExamples).toHaveLength(2);
    expect(yesNoExamples[0]!.storyId).toBe("00001");
    expect(yesNoExamples[0]!.jp).toBe("nei5 heoi3 m4 heoi3 ngo5 ge3 uk1 kei2");
    expect(yesNoExamples[1]!.storyId).toBe("00002");
    expect(yesNoExamples[1]!.sent).toBe(2);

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
      concepts[2]!,
      [plainStory, repeatedStory, stories[0]!],
      2,
    );
    expect(filteredExamples.map((ex) => ex.storyId)).toEqual([
      "00001",
      "00005",
    ]);

    const clonedStory: StoryDetail = {
      ...stories[0]!,
      id: "00003",
      order: 0,
    };
    const tieExamples = extractConceptExamples(
      concepts[2]!,
      [stories[0]!, clonedStory],
      2,
    );
    expect(tieExamples[0]!.storyId).toBe("00003");

    const byId = new Map(stories.map((s) => [s.id, s]));
    const curated = buildCuratedConceptExamples(
      [
        { storyId: "00001", sent: 1, tokens: ["去唔去"] },
        { storyId: "99999", sent: 1, tokens: ["x"] },
        { storyId: "00001", sent: 99, tokens: ["y"] },
      ],
      byId,
    );
    expect(curated).toHaveLength(1);
    expect(curated[0]!.storyId).toBe("00001");
    expect(curated[0]!.matchedTokens).toEqual(["去唔去"]);
  });
});
