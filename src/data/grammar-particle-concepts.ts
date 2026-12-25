import type { GrammarConcept } from "../types/index.js";

const WIKI_GRAMMAR = "https://en.wikipedia.org/wiki/Cantonese_grammar";
const OC_BASE = "https://opencantonese.org/books/cantonese-life-1";

export const PARTICLE_GRAMMAR_CONCEPTS: GrammarConcept[] = [
  {
    slug: "possessive-ge",
    order: 11,
    category: "nouns-connectors",
    title: "Possession & Modifiers with 嘅 (ge3)",
    markers: ["嘅"],
    shortHint:
      "Links owners or descriptions to a noun ('X's Y' or 'a [description] Y').",
    pattern: "Owner / Description + 嘅 + Noun  (or Owner + Classifier + Noun)",
    explanation: [
      "Mid-sentence 嘅 (ge3) works like English ''s' or 'of' to link a possessor to a noun (爸爸嘅屋企 'dad's home'), and also links adjectives or longer clauses to the noun they describe.",
      "In casual spoken Cantonese, a single owned item often uses a classifier instead of 嘅 (我本書 'my book', 佢隻貓 'their cat'), and plural owned items use 啲 (你啲書 'your books').",
    ],
    matchRule: {
      nonFinalTokens: ["嘅"],
    },
    externalLinks: [
      {
        label: "2.4 Possessive Constructions I",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-2/2-4-possessive-constructions-i`,
      },
      {
        label: "Possessives",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Possessives`,
      },
    ],
  },
  {
    slug: "connectors",
    order: 12,
    category: "nouns-connectors",
    title: "Core Connectors (同埋, 都, 因為…所以, 但係)",
    markers: ["同埋", "都", "因為", "所以", "但係", "不過"],
    shortHint:
      "同埋 joins nouns ('and'); 都 ('also / all') goes before verbs; 因為…所以 gives 'because…so'.",
    pattern: "A 同埋 B  ·  Subject + 都 + Verb  ·  因為 Reason，所以 Result",
    explanation: [
      "同 (tung4) and 同埋 (tung4 maai4) mean 'and' when joining nouns or noun phrases (and 同 also means 'with').",
      "都 (dou1, 'also / all / even') is an adverb that always sits right before the verb—never at the end of a sentence like English 'too'.",
      "To connect clauses, Cantonese frequently pairs 因為 (because) + 所以 (so) together in the same sentence, and uses 但係 or 不過 for 'but / however'.",
    ],
    matchRule: {
      tokens: ["同", "同埋", "都", "因為", "所以", "但係", "不過"],
    },
    externalLinks: [
      {
        label: "3.3 The Conjunctions 同 and 同埋",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-3/3-3-the-conjunctions-tung4-and-and-tung4-maai4-and`,
      },
      {
        label: "9.7 The Conjunctions 因為 and 所以",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-2/lesson-9/9-7-the-conjunctions-jan1-wai6-because-and-so2-ji5-so`,
      },
      {
        label: "Cantonese grammar",
        source: "Wikipedia",
        url: WIKI_GRAMMAR,
      },
    ],
  },
  {
    slug: "location-hai",
    order: 13,
    category: "location-aspect",
    title: "Location with 喺 (hai2, 'at / in / on / from')",
    markers: ["喺", "喺度"],
    shortHint:
      "Put '喺 + Place' before the action verb ('in the park walk'), or alone for 'be at'.",
    pattern: "Subject + 喺 + Place + [Verb]  e.g., 喺公園行",
    explanation: [
      "喺 (hai2) functions both as a main verb ('to be at/in/on', e.g., 我喺屋企 'I am at home') and as a preposition/coverb placed before an action verb to tell where the action happens (喺公園行 'walk in the park').",
      "Before movement verbs like 嚟 ('come'), 喺 can also mean 'from' (喺邊度嚟 'come from where'). 喺度 (hai2 dou6) means 'here / right here' and can also mark an ongoing action.",
    ],
    matchRule: {
      tokens: ["喺", "喺度"],
    },
    externalLinks: [
      {
        label: "Lesson 7: Preposition 喺 ('in, on, at')",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-2/lesson-7`,
      },
      {
        label: "8.4 Preposition 喺 II ('from')",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-2/lesson-8/8-4-the-preposition-hai2-hoeng2-ii-from`,
      },
      {
        label: "Locative 喺",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Copula_("to_be")`,
      },
    ],
  },
  {
    slug: "aspect-zo",
    order: 14,
    category: "location-aspect",
    title: "Completed Aspect 咗 (zo2)",
    markers: ["咗"],
    shortHint:
      "Attach 咗 right after a verb to mark a completed action whose result applies now.",
    pattern: "Verb + 咗 + [Object]  e.g., 食咗飯, 唔見咗",
    explanation: [
      "咗 (zo2) is the perfective aspect marker, attached immediately after a verb to emphasize that an action has been completed (often similar to English 'have done' or simple past).",
      "With adjectives or state verbs, 咗 expresses a change ('has become …'). Remember: to negate a completed action, drop 咗 and put 冇 before the verb (我冇去 'I didn't go').",
    ],
    matchRule: {
      tokens: ["咗"],
      tokenSuffixes: ["咗"],
      excludeTokens: ["除咗", "為咗"],
    },
    externalLinks: [
      {
        label: "13.4 The Aspect Particle 咗 (Perfective)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-3/lesson-13/13-4-the-aspect-particle-zo2-perfective`,
      },
      {
        label: "Verbal aspect (咗)",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Verbal_aspect`,
      },
    ],
  },
  {
    slug: "aspect-gan-zyu",
    order: 15,
    category: "location-aspect",
    title: "Ongoing & Brief Aspect: 緊 (gan2), 住 (zyu6), 吓 (haa5)",
    markers: ["緊", "住", "吓"],
    shortHint:
      "Verb + 緊 = doing right now; Verb + 住 = continuous state; Verb + 吓 = briefly / try.",
    pattern: "Verb + 緊 ('-ing') · Verb + 住 ('staying -ed') · Verb + 吓 ('a bit')",
    explanation: [
      "緊 (gan2) marks an active, dynamic action in progress right now (e.g., 著緊衫 'putting on clothes', 食緊飯 'eating').",
      "住 (zyu6) marks a continuous, steady state without change (e.g., 著住衫 'wearing clothes', 拎住 'holding').",
      "吓 (haa5, also written 下) softens a verb into a brief or casual action (e.g., 睇吓 'take a quick look', 試吓 'give it a try').",
    ],
    matchRule: {
      tokens: [
        "緊",
        "睇吓",
        "試吓",
        "行吓",
        "等吓",
        "玩吓",
        "着住",
        "著住",
        "拎住",
        "攞住",
        "抱住",
        "揸住",
        "記住",
        "等住",
        "望住",
        "睇住",
        "坐住",
        "企住",
        "捉住",
        "戴住",
        "諗住",
      ],
      tokenSuffixes: ["緊", "吓"],
      excludeTokens: ["緊緊", "掹掹緊", "著緊", "捉緊"],
    },
    externalLinks: [
      {
        label: "21.5 The Aspect Particle 吓 (Delimitative)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-5/lesson-21/21-5-the-aspect-particle-haa5-delimitative`,
      },
      {
        label: "Aspect Particles in Grammar Index",
        source: "Open Cantonese",
        url: `${OC_BASE}/grammar-index`,
      },
      {
        label: "Verbal aspect (緊 / 住 / 吓)",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Verbal_aspect`,
      },
    ],
  },
  {
    slug: "aspect-gwo",
    order: 16,
    category: "location-aspect",
    title: "Experience & Comparisons with 過 (gwo3)",
    markers: ["過"],
    shortHint:
      "After a verb: 'have ever done before'; after an adjective: 'more … than'.",
    pattern: "Verb + 過 ('have experienced')  ·  A + Adj + 過 + B ('A is more Adj than B')",
    explanation: [
      "After a verb, 過 (gwo3) marks past experience—something happened at least once in the past and is no longer ongoing (e.g., 我去過香港 'I have been to Hong Kong').",
      "After an adjective, 過 forms Cantonese comparisons directly: A + Adjective + 過 + B (e.g., 佢高過我 's/he is taller than me').",
    ],
    matchRule: {
      tokens: [
        "去過",
        "食過",
        "見過",
        "睇過",
        "聽過",
        "試過",
        "住過",
        "玩過",
        "做過",
        "買過",
        "學過",
        "好過",
        "大過",
        "多過",
        "快過",
        "高過",
        "細過",
        "重過",
        "長過",
      ],
      glossTokens: [
        { token: "過", glossIncludes: ["-ed", "-en", "than", "-er"] },
      ],
    },
    externalLinks: [
      {
        label: "Lesson 13: 咗 vs 過 Comparison (13.5)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-3/lesson-13`,
      },
      {
        label: "Comparison & Experiential 過",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Comparison`,
      },
    ],
  },
  {
    slug: "modals-and-resultatives",
    order: 17,
    category: "location-aspect",
    title: "Modals & Result Particles (想, 可以, 識, 到, 晒, 返)",
    markers: ["想", "可以", "識", "會", "到", "晒", "返"],
    shortHint:
      "Modals go before verbs ('want / can / will'); particles after verbs show outcome ('heard / all / back').",
    pattern: "Modal + Verb  ·  Verb + 到 (succeed) / 晒 (all) / 返 (back)",
    explanation: [
      "Common modal verbs sit directly before the main verb: 想 (want to), 要 (need/want to), 可以 (can/may), 識 (know how to), and 會 (will / tend to).",
      "Verbal particles attach right after a verb to show result or completeness: 到/倒 (dou2, successfully achieve—like 聽到 'hear', 搵到 'find'), 晒 (saai3, 'all / completely'), and 返 (faan1, 'back / again').",
    ],
    matchRule: {
      tokens: ["想", "可以", "識", "會", "聽到", "見到", "搵到", "睇到", "晒", "返"],
      tokenSuffixes: ["晒", "返"],
      excludeTokens: ["一去不復返"],
    },
    externalLinks: [
      {
        label: "Modal Verbs & Verbal Particles Index",
        source: "Open Cantonese",
        url: `${OC_BASE}/grammar-index`,
      },
      {
        label: "Verbal aspect & Returning 返",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Verbal_aspect`,
      },
    ],
  },
  {
    slug: "sfp-lai-gaa",
    order: 18,
    category: "particles",
    title: "Assertion & Explanation: 嚟㗎 (lai4 gaa3) / 嘅 (ge3)",
    markers: ["嚟㗎", "㗎", "嘅"],
    shortHint:
      "Sentence-final 嚟 and 㗎 (contraction of 嘅+呀) assert, identify, or explain facts.",
    pattern: "[係] + Noun/Fact + 嚟㗎 / 㗎 / 嘅",
    explanation: [
      "At the end of a sentence, 嚟 (lai4/lei4) identifies what something is ('It's a …' / 'What … is this?'), and 嘅 (ge3) adds matter-of-fact certainty.",
      "In natural spoken Hong Kong Cantonese, 嘅 + 呀 routinely fuses into a single syllable 㗎 (gaa3), producing the classic everyday ending 嚟㗎 (e.g., 咩聲嚟㗎？ 'What sound is that?').",
    ],
    matchRule: {
      tokens: ["嚟㗎", "㗎"],
      sentenceFinalTokens: ["嘅"],
      glossTokens: [{ token: "嚟", glossIncludes: ["(particle)"] }],
    },
    externalLinks: [
      {
        label: "2.6 The Sentence Particle 嚟 (Assertion)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-2/2-6-the-sentence-particle-lai4-lei4-assertion`,
      },
      {
        label: "2.7 The Sentence Particle 嘅 (Assertion)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-2/2-7-the-sentence-particle-ge3-assertion`,
      },
      {
        label: "Sentence-final 嚟㗎 & 嘅",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Possessives`,
      },
    ],
  },
  {
    slug: "sfp-laa",
    order: 19,
    category: "particles",
    title: "Change of State & Suggestions: 喇 (laa3) / 啦 (laa1)",
    markers: ["喇", "啦", "嘞"],
    shortHint:
      "喇 (low/mid) signals 'now / already' (change of state); 啦 (high) softens suggestions and requests.",
    pattern: "Statement + 喇 ('now / already')  ·  Suggestion + 啦 ('let's / come on')",
    explanation: [
      "喇 (laa3, mid-level tone) marks a new situation or change of state—often translating to 'now', 'already', or 'finally' (e.g., 返到屋企喇 'We're home now!').",
      "啦 (laa1, high-level tone) makes suggestions, invitations, and requests sound warm and friendly (e.g., 一齊去啦 'Let's go together!'). (In casual writing, 啦 is sometimes used for both tones.)",
    ],
    matchRule: {
      sentenceFinalTokens: ["啦", "喇", "嘞"],
    },
    externalLinks: [
      {
        label: "Lesson 13: Sentence Particle 喇 (13.6)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-3/lesson-13`,
      },
      {
        label: "Sentence particles",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Sentence_particles`,
      },
    ],
  },
  {
    slug: "sfp-aa-ne-wo",
    order: 20,
    category: "particles",
    title: "Everyday Mood Particles: 呀/啊, 呢, 喎, 咩, 囉",
    markers: ["呀", "啊", "呢", "喎", "咩", "囉"],
    shortHint:
      "Tiny sentence-final particles add warmth, curiosity, surprise, or realization without changing literal meaning.",
    pattern: "Sentence + 呀 (soften) / 呢 (what about?) / 喎 (realize) / 咩 (really?)",
    explanation: [
      "Spoken Cantonese sounds abrupt without sentence-final particles (SFPs), and you can even stack them. They carry tone of voice that English expresses with pitch.",
      "呀 / 啊 (aa3) softens statements and questions; 呢 (ne1) asks 'how about…?' or shows wonder; 喎 (wo3) highlights a realization or gentle reminder; 咩 (me1) turns a statement into a surprised yes–no question; 囉 (lo1) implies 'obviously / naturally'.",
    ],
    matchRule: {
      sentenceFinalTokens: ["呀", "啊", "喎", "囉", "咋"],
      glossTokens: [
        {
          token: "呢",
          glossIncludes: ["(particle)"],
          sentenceFinalOnly: true,
        },
        {
          token: "咩",
          glossIncludes: ["(particle)", "meh"],
          sentenceFinalOnly: true,
        },
      ],
    },
    externalLinks: [
      {
        label: "Lesson 1: Intro to Sentence Particles (呀, 呢)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-1`,
      },
      {
        label: "Sentence Particles Index",
        source: "Open Cantonese",
        url: `${OC_BASE}/grammar-index`,
      },
      {
        label: "Sentence particles",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Sentence_particles`,
      },
    ],
  },
];
