import type { GrammarConcept } from "../types/index.js";

const WIKI_GRAMMAR = "https://en.wikipedia.org/wiki/Cantonese_grammar";
const OC_BASE = "https://opencantonese.org/books/cantonese-life-1";

export const CORE_GRAMMAR_CONCEPTS: GrammarConcept[] = [
  {
    slug: "jyutping-tones",
    order: 1,
    category: "foundations",
    title: "Jyutping & the 6 Tones",
    markers: ["1", "2", "3", "4", "5", "6"],
    shortHint:
      "Every syllable has a tone number 1–6 that changes word meaning.",
    pattern: "Initial + Final + Tone (1–6)  e.g., si1 詩 vs si6 事",
    explanation: [
      "Jyutping is the standard Hong Kong romanization for Cantonese. Each syllable is written with letters plus a tone number from 1 to 6.",
      "Tones 1 (high level), 3 (mid level), and 6 (low level) hold a steady pitch; Tone 2 (high rising) and Tone 5 (low rising) rise; Tone 4 (low falling) drops low. Syllables ending in -p, -t, or -k are short, unreleased 'checked' stops.",
    ],
    notes: [
      "In everyday Hong Kong speech, many speakers merge initial n- into l- (e.g., 你 nei5 sounding like lei5) or drop initial ng-.",
    ],
    externalLinks: [
      {
        label: "Cantonese Pronunciation Guide",
        source: "Open Cantonese",
        url: `${OC_BASE}/pronunciation-guide`,
      },
      {
        label: "Interactive Jyutping Chart",
        source: "Open Cantonese",
        url: `${OC_BASE}/pronunciation-guide/jyutping-chart`,
      },
      {
        label: "Tones Visual Guide",
        source: "Open Cantonese",
        url: `${OC_BASE}/pronunciation-guide/pronunciation-lesson-1/13-tones`,
      },
      {
        label: "Jyutping overview",
        source: "Wikipedia",
        url: "https://en.wikipedia.org/wiki/Jyutping",
      },
    ],
  },
  {
    slug: "word-order",
    order: 2,
    category: "foundations",
    title: "Basic Word Order & Unconjugated Verbs",
    markers: ["SVO"],
    shortHint:
      "Subject + (Time) + (Place) + Verb + Object; verbs never conjugate for tense or person.",
    pattern: "Subject + [Time] + [喺 Place] + Verb + Object + [Particle]",
    explanation: [
      "Cantonese follows Subject–Verb–Object word order like English, with time and location phrases placed before the main verb.",
      "Verbs never change form for 'I / you / he' or past / present / future. Instead, time words (e.g., 今日 today, 尋日 yesterday) and optional aspect particles (咗, 緊, 過) show when or how an action unfolds.",
      "Adjectives act like stative verbs on their own—you normally omit 係 ('to be') before an adjective (e.g., 我好開心 'I [am] very happy').",
    ],
    externalLinks: [
      {
        label: "Word Order & Word Classes (0.6)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-0/6-introduction-to-cantonese`,
      },
      {
        label: "Cantonese grammar overview",
        source: "Wikipedia",
        url: WIKI_GRAMMAR,
      },
    ],
  },
  {
    slug: "pronouns",
    order: 3,
    category: "foundations",
    title: "Pronouns & Plural 哋 (dei6)",
    markers: ["我", "你", "佢", "我哋", "你哋", "佢哋"],
    shortHint:
      "Same form for subject/object; add 哋 only to pronouns for plural; 佢 is gender-neutral.",
    pattern: "我 I/me · 你 you · 佢 he/she/it  + 哋 → we / you (pl.) / they",
    explanation: [
      "Cantonese pronouns do not change between subject and object: 我 means both 'I' and 'me', and 佢 (keoi5) covers 'he', 'she', 'him', 'her', and (for animate beings) 'it'.",
      "Adding 哋 (dei6) makes a pronoun plural (我哋 we, 你哋 you all, 佢哋 they). Unlike English '-s', 哋 is only attached to pronouns—never to regular nouns.",
    ],
    matchRule: {
      tokens: ["我哋", "你哋", "佢哋", "佢"],
    },
    externalLinks: [
      {
        label: "1.1 Personal Pronouns",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-1/1-1-personal-pronouns`,
      },
      {
        label: "Pronouns",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Pronouns`,
      },
    ],
  },
  {
    slug: "hai-to-be",
    order: 4,
    category: "verbs-questions",
    title: "Identity Verb 係 (hai6, 'to be')",
    markers: ["係", "唔係"],
    shortHint:
      "Links nouns ('A is B') and emphasizes facts; not used before plain adjectives.",
    pattern: "A + 係 / 唔係 + Noun",
    explanation: [
      "Use 係 (hai6) to equate two nouns ('is / am / are / was'), and 唔係 (m4 hai6) for 'is not'.",
      "Do not put 係 before plain adjectives like 'hungry' or 'tall'—adjectives work directly as predicates (often paired with a degree word like 好 'very'). When 係 is paired with 嘅 or 嚟㗎 at the end of a sentence, it adds emphasis ('It's that…').",
    ],
    matchRule: {
      tokens: ["係", "唔係"],
    },
    externalLinks: [
      {
        label: "Lesson 1: The Verb 係 (1.2)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-1`,
      },
      {
        label: "Copula ('to be')",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Copula_("to_be")`,
      },
    ],
  },
  {
    slug: "negation-m",
    order: 5,
    category: "verbs-questions",
    title: "Negation 唔 (m4) & 'Don't' 唔好 (m4 hou2)",
    markers: ["唔", "唔好", "咪"],
    shortHint:
      "Put 唔 before verbs/adjectives for 'not'; use 唔好 or 咪 for 'don't…'.",
    pattern: "唔 + Verb/Adj ('not')  ·  唔好 / 咪 + Verb ('don't…')",
    explanation: [
      "Most Cantonese negation words start with m-: put 唔 (m4) right in front of a verb or adjective to negate it (唔係 not be, 唔知 don't know, 唔凍 not cold).",
      "For negative commands ('don't do X'), use 唔好 (m4 hou2) or 咪 (mai5) before the verb. Two key exceptions: never say *唔有 (use 冇) and never combine 唔 with completed 咗 (use 冇 + verb for 'did not do').",
    ],
    matchRule: {
      tokens: ["唔", "唔好", "唔使", "唔知", "唔會", "唔可以", "唔想", "咪"],
    },
    externalLinks: [
      {
        label: "4.2 The Adverb 唔 ('not')",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-4/4-2-the-adverb-m4-not`,
      },
      {
        label: "Negations",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Negations`,
      },
    ],
  },
  {
    slug: "have-jau-mou",
    order: 6,
    category: "verbs-questions",
    title: "Have & Exist: 有 (jau5) / 冇 (mou5)",
    markers: ["有", "冇", "有冇"],
    shortHint:
      "有 means 'have / there is'; its negative is always 冇 (never 唔有), also used for 'did not'.",
    pattern: "Subject + 有 / 冇 + Object  ·  冇 + Verb ('did not …')",
    explanation: [
      "有 (jau5) expresses both possession ('have') and existence ('there is / are'). Its negative counterpart is always 冇 (mou5, 'not have / there isn't')—never *唔有.",
      "Placed before another verb, 冇 also negates completed past actions (e.g., 我冇食 'I didn't eat').",
    ],
    matchRule: {
      tokens: ["冇", "有"],
    },
    externalLinks: [
      {
        label: "11.5 The Verbs 有 and 冇",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-3/lesson-11/11-5-the-verbs-jau5-to-have-and-mou5-to-not-have`,
      },
      {
        label: "Negations (有 / 冇)",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Negations`,
      },
    ],
  },
  {
    slug: "yes-no-questions",
    order: 7,
    category: "verbs-questions",
    title: "Yes–No Questions (X-唔-X, 係咪, 有冇, 未)",
    markers: ["係唔係", "係咪", "有冇", "好唔好", "未"],
    shortHint:
      "Ask yes–no questions by pairing Verb-唔-Verb, 有冇, or ending with 未 ('yet?').",
    pattern: "Verb + 唔 + Verb?  ·  係咪…?  ·  有冇…?  ·  …咗…未?",
    explanation: [
      "Cantonese does not invert subject and verb to ask a yes–no question. Instead, the most common pattern repeats the main verb or adjective as X-唔-X: 係唔係 (often contracted to 係咪 'is it?'), 好唔好 ('is it good / okay?'), or 鍾唔鍾意 ('do you like?').",
      "For 'have' or past actions, pair 有冇 ('do you have / did you…?'). To ask whether something has happened yet, put 未 (mei6) at the end of the question.",
    ],
    matchRule: {
      tokens: [
        "係唔係",
        "係咪",
        "有冇",
        "好唔好",
        "可唔可以",
        "鍾唔鍾意",
        "知唔知",
        "知唔知道",
        "識唔識",
        "去唔去",
        "得唔得",
      ],
      sentenceFinalTokens: ["未"],
      aNotAPattern: true,
    },
    externalLinks: [
      {
        label: "Lesson 4: X-not-X Questions (4.4)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-4`,
      },
      {
        label: "Lesson 13: 有冇 & 未",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-3/lesson-13`,
      },
      {
        label: "Yes–no questions",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Yes–no_questions`,
      },
    ],
  },
  {
    slug: "question-words",
    order: 8,
    category: "verbs-questions",
    title: "Question Words (咩, 邊個, 邊度, 點解, 幾多)",
    markers: ["咩", "邊個", "邊度", "點解", "幾時", "幾多", "點樣"],
    shortHint:
      "Question words stay in the exact same spot as the answer—no word-order flip.",
    pattern: "你去邊度？ ('You go where?')  ·  佢係邊個？ ('S/he is who?')",
    explanation: [
      "Unlike English, Cantonese leaves question words in place rather than moving them to the start of the sentence. Simply replace the unknown part of a statement with the question word.",
      "Core set: 咩 / 乜嘢 (what), 邊個 (who / which one), 邊度 (where), 幾時 (when), 點解 (why), 點 / 點樣 (how), and 幾多 (how many / how much).",
    ],
    matchRule: {
      tokens: ["乜嘢", "邊個", "邊度", "點解", "幾時", "幾多", "點樣"],
      glossTokens: [{ token: "咩", glossIncludes: ["what"] }],
    },
    externalLinks: [
      {
        label: "Lesson 7: 邊度 & Wh-Question Placement",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-2/lesson-7`,
      },
      {
        label: "Interrogative words",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Interrogative_words`,
      },
    ],
  },
  {
    slug: "classifiers",
    order: 9,
    category: "nouns-connectors",
    title: "Classifiers / Measure Words (個, 隻, 本, 啲)",
    markers: ["個", "隻", "本", "條", "啲"],
    shortHint:
      "Nouns need a classifier after numbers or 'this/that'; 個 is general, 隻 is for animals, 啲 is plural/some.",
    pattern: "Number / 呢 / 嗰 + Classifier + Noun  e.g., 三個人, 一隻貓, 啲書",
    explanation: [
      "Whenever you count a noun or point to it with 呢 ('this') or 嗰 ('that'), Cantonese places a classifier between the number/demonstrative and the noun.",
      "Classifiers match a noun's type or shape: 個 (go3) is the everyday default (and works for people), 隻 (zek3) is used for animals and one of a pair, 本 (bun2) for books, 條 (tiu4) for long flexible things. 啲 (di1) acts as the plural/mass classifier ('some / these / those').",
      "In Cantonese, a bare Classifier + Noun (like 架車 'the car') can also mean 'the [noun]' on its own.",
    ],
    matchRule: {
      tokens: ["個", "隻", "本", "條", "張", "架", "啲", "一啲", "一個", "一隻"],
    },
    externalLinks: [
      {
        label: "2.1 Introduction to Classifiers",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-2/2-1-introduction-to-classifiers`,
      },
      {
        label: "Classifiers",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Classifiers`,
      },
    ],
  },
  {
    slug: "demonstratives",
    order: 10,
    category: "nouns-connectors",
    title: "This & That: 呢 (ni1) / 嗰 (go2)",
    markers: ["呢個", "嗰個", "呢啲", "嗰啲", "呢度", "嗰度"],
    shortHint:
      "呢 points near ('this / here'); 嗰 points far ('that / there'), paired with a classifier or 度.",
    pattern: "呢 / 嗰 + Classifier + Noun  ·  呢度 (here) / 嗰度 (there)",
    explanation: [
      "Use 呢 (ni1, often pronounced nei1) for things close by and 嗰 (go2) for things farther away. Follow with a singular classifier (呢個 this one, 嗰隻 that animal) or 啲 for plural/mass nouns (呢啲 these, 嗰啲 those).",
      "Combine with 度 (dou6) to say 'here' (呢度) and 'there' (嗰度).",
    ],
    matchRule: {
      tokens: [
        "呢個",
        "呢啲",
        "呢度",
        "嗰個",
        "嗰啲",
        "嗰度",
        "呢隻",
        "嗰隻",
        "呢本",
        "嗰本",
      ],
      glossTokens: [
        { token: "呢", glossIncludes: ["this", "these"] },
        { token: "嗰", glossIncludes: ["that", "those"] },
      ],
    },
    externalLinks: [
      {
        label: "Lesson 2: Demonstratives (2.5)",
        source: "Open Cantonese",
        url: `${OC_BASE}/unit-1/lesson-2/2-1-introduction-to-classifiers`,
      },
      {
        label: "Demonstratives",
        source: "Wikipedia",
        url: `${WIKI_GRAMMAR}#Demonstratives`,
      },
    ],
  },
];
