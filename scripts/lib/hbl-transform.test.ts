import { describe, it, expect } from "vitest";
import {
  alignTokensWithJyutping,
  buildHblDataset,
  buildSpokenRankMap,
  computeBlendScore,
  hasCjk,
  normalizeSpokenVariant,
  orderBooksGreedy,
  parseColumnarRows,
  type RawBook,
  type RawChar,
  type RawGloss,
  type RawMand,
  type RawSent,
} from "./hbl-transform.js";

describe("hbl-transform", () => {
  it("detects CJK characters and normalizes HK variants", () => {
    expect(hasCjk("買嘢")).toBe(true);
    expect(hasCjk("OK!")).toBe(false);
    expect(normalizeSpokenVariant("揾噉樣")).toBe("搵咁樣");
  });

  it("parses columnar JSON in both object-keyed and array forms", () => {
    expect(parseColumnarRows({})).toEqual([]);
    expect(parseColumnarRows({ a: undefined as unknown as unknown[] })).toEqual(
      [],
    );

    const objForm = parseColumnarRows<{ id: string; v: number }>({
      id: { "0": "a", "1": "b" },
      v: { "0": 1, "1": 2 },
    });
    expect(objForm).toEqual([
      { id: "a", v: 1 },
      { id: "b", v: 2 },
    ]);

    const arrForm = parseColumnarRows<{ id: string; v: number }>({
      id: ["x", "y"],
      v: [10, 20],
    });
    expect(arrForm).toEqual([
      { id: "x", v: 10 },
      { id: "y", v: 20 },
    ]);
  });

  it("aligns gloss tokens with per-character Jyutping and skips punctuation", () => {
    const glosses: RawGloss[] = [
      { id: "00001", pg: 1, sent: 1, glo: 3, C: "。", E: "" },
      { id: "00001", pg: 1, sent: 1, glo: 1, C: "買嘢", E: "shopping" },
      { id: "00001", pg: 1, sent: 1, glo: 2, C: "OK", E: "ok" },
      { id: "00001", pg: 1, sent: 1, glo: 4, C: "   ", E: "" },
      { id: "00001", pg: 1, sent: 1, glo: 5, C: "好", E: "good" },
    ];
    const chars: RawChar[] = [
      { id: "00001", pg: 1, sent: 1, char: 2, C: "嘢", jyutping: "je5" },
      { id: "00001", pg: 1, sent: 1, char: 1, C: "買", jyutping: "maai5" },
      { id: "00001", pg: 1, sent: 1, char: 3, C: "無", jyutping: "" },
    ];

    const tokens = alignTokensWithJyutping(glosses, chars);
    expect(tokens).toEqual([
      { c: "買嘢", jp: "maai5 je5", e: "shopping", w: "買嘢" },
      { c: "OK", jp: "", e: "ok" },
      { c: "。", jp: "", e: "" },
      { c: "好", jp: "", e: "good", w: "好" },
    ]);
  });

  it("handles missing jyutping on matched chars cleanly", () => {
    const glosses: RawGloss[] = [
      { id: "00001", pg: 1, sent: 1, glo: 1, C: "買", E: "buy" },
    ];
    const chars: RawChar[] = [
      { id: "00001", pg: 1, sent: 1, char: 1, C: "買", jyutping: "" },
    ];
    expect(alignTokensWithJyutping(glosses, chars)).toEqual([
      { c: "買", jp: "", e: "buy", w: "買" },
    ]);
  });

  it("aligns Jyutping across long non-CJK runs, CJK Extension chars (㗎), and caps CJK lookahead", () => {
    const glosses: RawGloss[] = [
      { id: "00032", pg: 1, sent: 1, glo: 1, C: "Rose", E: "Rose" },
      { id: "00032", pg: 1, sent: 1, glo: 2, C: "：「", E: "" },
      { id: "00032", pg: 1, sent: 1, glo: 3, C: "好", E: "very" },
      { id: "00032", pg: 1, sent: 1, glo: 4, C: "㗎", E: "(particle)" },
      { id: "00032", pg: 1, sent: 1, glo: 5, C: "缺", E: "missing" },
    ];
    const chars: RawChar[] = [
      { id: "00032", pg: 1, sent: 1, char: 1, C: "R", jyutping: "" },
      { id: "00032", pg: 1, sent: 1, char: 2, C: "o", jyutping: "" },
      { id: "00032", pg: 1, sent: 1, char: 3, C: "s", jyutping: "" },
      { id: "00032", pg: 1, sent: 1, char: 4, C: "e", jyutping: "" },
      { id: "00032", pg: 1, sent: 1, char: 5, C: "：", jyutping: "" },
      { id: "00032", pg: 1, sent: 1, char: 6, C: "「", jyutping: "" },
      { id: "00032", pg: 1, sent: 1, char: 7, C: "好", jyutping: "hou2" },
      { id: "00032", pg: 1, sent: 1, char: 8, C: "㗎", jyutping: "gaa3" },
      { id: "00032", pg: 1, sent: 1, char: 9, C: "一", jyutping: "jat1" },
      { id: "00032", pg: 1, sent: 1, char: 10, C: "二", jyutping: "ji6" },
      { id: "00032", pg: 1, sent: 1, char: 11, C: "三", jyutping: "saam1" },
      { id: "00032", pg: 1, sent: 1, char: 12, C: "四", jyutping: "sei3" },
      { id: "00032", pg: 1, sent: 1, char: 13, C: "五", jyutping: "ng5" },
      { id: "00032", pg: 1, sent: 1, char: 14, C: "六", jyutping: "luk6" },
      { id: "00032", pg: 1, sent: 1, char: 15, C: "缺", jyutping: "kyut3" },
    ];
    expect(alignTokensWithJyutping(glosses, chars)).toEqual([
      { c: "Rose", jp: "", e: "Rose" },
      { c: "：「", jp: "", e: "" },
      { c: "好", jp: "hou2", e: "very", w: "好" },
      { c: "㗎", jp: "gaa3", e: "(particle)", w: "㗎" },
      { c: "缺", jp: "", e: "missing", w: "缺" },
    ]);
  });

  it("builds spoken rank map and computes blended scores", () => {
    const map = buildSpokenRankMap([
      { rank: 1, char: " 係 " },
      { rank: 2, char: "係" },
      { rank: 3, char: "   " },
      { rank: 10, char: "揾" },
    ]);
    expect(map.get("係")).toBe(1);
    expect(map.get("搵")).toBe(10);
    expect(map.size).toBe(2);

    expect(computeBlendScore(0, 0, undefined)).toBe(0);
    expect(computeBlendScore(10, 10, 1)).toBeCloseTo(1.0);
    expect(computeBlendScore(5, 10, 1001)).toBeCloseTo(0.325);
  });

  it("orders books greedily within each level by fewest unseen words", () => {
    const books: RawBook[] = [
      {
        id: "00002",
        lvl: 2,
        title_C: "二",
        title_E: "Two",
        adult: false,
        verif_transl: true,
        has_swc: false,
        hbl_url: "",
        attribs: "",
      },
      {
        id: "00003",
        lvl: 1,
        title_C: "三",
        title_E: "Three",
        adult: false,
        verif_transl: true,
        has_swc: false,
        hbl_url: "",
        attribs: "",
      },
      {
        id: "00001",
        lvl: 1,
        title_C: "一",
        title_E: "One",
        adult: false,
        verif_transl: true,
        has_swc: false,
        hbl_url: "",
        attribs: "",
      },
      {
        id: "00004",
        lvl: 1,
        title_C: "四",
        title_E: "Four",
        adult: false,
        verif_transl: true,
        has_swc: false,
        hbl_url: "",
        attribs: "",
      },
    ];
    const bookWords = new Map<string, Set<string>>([
      ["00001", new Set(["我", "好", "食"])],
      ["00003", new Set(["我", "好"])],
      ["00004", new Set(["我", "好", "去"])],
    ]);
    const ordered = orderBooksGreedy(books, bookWords);
    expect(ordered.map((b) => b.id)).toEqual([
      "00003",
      "00001",
      "00004",
      "00002",
    ]);
  });

  it("builds full HBL dataset with blended vocab, examples, and SWC", () => {
    const books: RawBook[] = [
      {
        id: "00001",
        lvl: 1,
        title_C: "買嘢",
        title_E: "Shopping",
        adult: false,
        verif_transl: true,
        has_swc: true,
        hbl_url: "https://hambaanglaang.hk/shopping/",
        attribs: "CC BY 4.0",
      },
      {
        id: "00002",
        lvl: 1,
        title_C: "返工",
        title_E: "Work",
        adult: true,
        verif_transl: false,
        has_swc: false,
        hbl_url: "https://hambaanglaang.hk/work/",
        attribs: "CC BY 4.0",
      },
      {
        id: "00003",
        lvl: 2,
        title_C: "空書",
        title_E: "Empty",
        adult: false,
        verif_transl: false,
        has_swc: false,
        hbl_url: "",
        attribs: "",
      },
    ];
    const sents: RawSent[] = [
      {
        id: "00001",
        pg: 1,
        sent: 2,
        C: "我好鍾意買嘢食。",
        E: "I like buying food.",
        verif_transl: true,
      },
      {
        id: "00001",
        pg: 1,
        sent: 1,
        C: "買嘢",
        E: "Shopping",
        verif_transl: true,
      },
      {
        id: "00002",
        pg: 1,
        sent: 1,
        C: "我返工買嘢食。",
        E: "I go to work and buy food.",
        verif_transl: false,
      },
      {
        id: "00002",
        pg: 1,
        sent: 2,
        C: "呢度有好多嘢可以買嘢食呀真係好正呀仲有好多其他嘢可以揀添。",
        E: "Long sentence.",
        verif_transl: false,
      },
    ];
    const mand: RawMand[] = [
      { id: "00001", pg: 1, sent: 2, C: "我很喜歡買東西吃。" },
    ];
    const glosses: RawGloss[] = [
      { id: "00001", pg: 1, sent: 1, glo: 1, C: "買嘢", E: "shopping" },
      { id: "00001", pg: 1, sent: 2, glo: 1, C: "我", E: "I" },
      { id: "00001", pg: 1, sent: 2, glo: 2, C: "好", E: "very" },
      { id: "00001", pg: 1, sent: 2, glo: 3, C: "買嘢", E: "buy things" },
      { id: "00001", pg: 1, sent: 2, glo: 4, C: "。", E: "" },
      { id: "00002", pg: 1, sent: 1, glo: 1, C: "我", E: "I" },
      { id: "00002", pg: 1, sent: 1, glo: 2, C: "買嘢", E: "shopping" },
      { id: "00002", pg: 1, sent: 2, glo: 1, C: "買嘢", E: "shop" },
    ];
    const chars: RawChar[] = [
      { id: "00001", pg: 1, sent: 1, char: 1, C: "買", jyutping: "maai5" },
      { id: "00001", pg: 1, sent: 1, char: 2, C: "嘢", jyutping: "je5" },
      { id: "00001", pg: 1, sent: 2, char: 1, C: "我", jyutping: "ngo5" },
      { id: "00001", pg: 1, sent: 2, char: 2, C: "好", jyutping: "hou2" },
      { id: "00001", pg: 1, sent: 2, char: 3, C: "買", jyutping: "maai5" },
      { id: "00001", pg: 1, sent: 2, char: 4, C: "嘢", jyutping: "je5" },
      { id: "00002", pg: 1, sent: 1, char: 1, C: "我", jyutping: "ngo5" },
      { id: "00002", pg: 1, sent: 1, char: 2, C: "買", jyutping: "maai5" },
      { id: "00002", pg: 1, sent: 1, char: 3, C: "嘢", jyutping: "je5" },
      { id: "00002", pg: 1, sent: 2, char: 1, C: "買", jyutping: "maai5" },
      { id: "00002", pg: 1, sent: 2, char: 2, C: "嘢", jyutping: "je5" },
    ];

    const out = buildHblDataset(
      {
        books,
        sents,
        mand,
        glosses,
        chars,
        spokenRef: [
          { rank: 1, char: "我" },
          { rank: 20, char: "買嘢" },
        ],
      },
      2,
    );

    expect(out.storiesIndex).toHaveLength(3);
    expect(out.vocab.coreCount).toBe(2);
    expect(out.vocab.words[0]!.id).toBe("我");
    expect(out.vocab.words[0]!.isCore).toBe(true);
    expect(out.vocab.words[1]!.id).toBe("買嘢");
    expect(out.vocab.words[1]!.gloss).toBe("shopping");
    expect(out.vocab.words[1]!.altGlosses).toContain("buy things");
    // Prefers nice-length sentence (4..28 chars) over 2-char title or >28-char sentence
    expect(out.vocab.words[1]!.examples[0]!.c.length).toBeGreaterThanOrEqual(4);
    expect(out.storiesById["00001"]!.sentences[1]!.swc).toBe(
      "我很喜歡買東西吃。",
    );
    expect(out.storiesById["00003"]!.sentences).toEqual([]);
  });

  it("caps selected examples at 3 distinct stories and breaks gloss ties alphabetically", () => {
    const mkBook = (id: string): RawBook => ({
      id,
      lvl: 1,
      title_C: id,
      title_E: id,
      adult: false,
      verif_transl: true,
      has_swc: false,
      hbl_url: "",
      attribs: "",
    });
    const ids = ["00001", "00002", "00003", "00004"];
    const out = buildHblDataset({
      books: ids.map(mkBook),
      sents: ids.map((id) => ({
        id,
        pg: 1,
        sent: 1,
        C: `我今日好開心${id}`,
        E: "Happy today",
        verif_transl: true,
      })),
      mand: [],
      glosses: [
        { id: "00001", pg: 1, sent: 1, glo: 1, C: "好", E: "zeta" },
        { id: "00002", pg: 1, sent: 1, glo: 1, C: "好", E: "alpha" },
        { id: "00003", pg: 1, sent: 1, glo: 1, C: "好", E: "beta" },
        { id: "00004", pg: 1, sent: 1, glo: 1, C: "好", E: "gamma" },
      ],
      chars: ids.map((id) => ({
        id,
        pg: 1,
        sent: 1,
        char: 1,
        C: "好",
        jyutping: "hou2",
      })),
      spokenRef: [],
    });

    const good = out.vocab.words[0]!;
    expect(good.gloss).toBe("alpha");
    expect(good.altGlosses).toEqual(["beta", "gamma", "zeta"]);
    expect(good.examples).toHaveLength(3);
  });

  it("handles empty sentence tokens, missing jp, same-story examples, and score/freq/id ties", () => {
    const out = buildHblDataset(
      {
        books: [
          {
            id: "00001",
            lvl: 1,
            title_C: "一",
            title_E: "One",
            adult: false,
            verif_transl: true,
            has_swc: false,
            hbl_url: "",
            attribs: "",
          },
        ],
        sents: [
          {
            id: "00001",
            pg: 1,
            sent: 1,
            C: "呢句好長少少測試用嘅句子",
            E: "Longer",
            verif_transl: true,
          },
          {
            id: "00001",
            pg: 1,
            sent: 2,
            C: "短句測試",
            E: "Short",
            verif_transl: true,
          },
          {
            id: "00001",
            pg: 1,
            sent: 3,
            C: "無標記句子",
            E: "No glosses",
            verif_transl: true,
          },
        ],
        mand: [],
        glosses: [
          { id: "00001", pg: 1, sent: 1, glo: 1, C: "甲", E: "first" },
          { id: "00001", pg: 1, sent: 1, glo: 2, C: "乙", E: "second" },
          { id: "00001", pg: 1, sent: 1, glo: 3, C: "丙", E: "third" },
          { id: "00001", pg: 1, sent: 2, glo: 1, C: "甲", E: "first" },
        ],
        chars: [],
        spokenRef: [],
      },
      1,
    );

    // Same spread (1): 甲 has freq 2 so ranks first; 丙 and 乙 tie on freq 1 so localeCompare orders them
    expect(out.vocab.words.map((w) => w.id)).toEqual(["甲", "丙", "乙"]);
    expect(out.vocab.words[0]!.jp).toBe("");
    // Same storyOrder: picks shorter nice-length sentence (sent 2)
    expect(out.vocab.words[0]!.examples[0]!.sent).toBe(2);
    expect(out.storiesById["00001"]!.sentences[2]!.tokens).toEqual([]);
  });
});
