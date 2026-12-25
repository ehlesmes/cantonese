import { describe, expect, it } from "vitest";
import type { StoryDetail } from "../../src/types/index.js";
import {
  buildHblWordDict,
  buildSbcAttribs,
  buildSbcStoryRecord,
  cleanDictGloss,
  EXTRA_CANTO_ENTRIES,
  isPureCjk,
  parseCantoReadingsLines,
  parseCcCantoLines,
  parseSbcLicense,
  parseSbcStoryHtml,
  tokenizeCantoneseSentence,
  type CantoDictEntry,
} from "./sbc-transform.js";

const SAMPLE_HTML = `
<html><body>
<div class="columns" id="text01">
  <h1><span class="def">一個好高嘅人</span>
    <span class="l1">一個好高嘅人</span>
    <span class="l2">一個很高的人</span>
    <span class="l3">A very tall man</span>
  </h1>
  <h3><a href="/storybooks-hongkong/stories/yue/level2">2級</a></h3>
</div>
<div id="text02" class="columns">
  <div class="column level2-txt l1"><h3>佢好高。</h3></div>
  <div class="column level2-txt l2"><h3>他很高。</h3></div>
  <div class="column level2-txt l3"><h3>He is &quot;very&quot; tall.</h3></div>
</div>
<div id="text03" class="columns">
  <div class="column level2-txt l1"><h3>   </h3></div>
</div>
<div id="colophon" class="columns">
  <h5><span class="colophon-heading">作者:</span> Cornelius Gulere</h5>
  <h5><span class="colophon-heading">插圖:</span> Catherine Groenewald</h5>
  <h5><span class="colophon-heading">譯文:</span> dohliam</h5>
  <h5><span class="colophon-heading">配音:</span> Zoe Lam</h5>
  <a rel="license" href="https://creativecommons.org/licenses/by-nc/3.0/deed.zh">CC</a>
</div>
</body></html>
`;

describe("scripts/lib/sbc-transform", () => {
  it("parses Storybooks Canada HTML metadata, pages, and license", () => {
    const parsed = parseSbcStoryHtml("0001", SAMPLE_HTML);
    expect(parsed.id).toBe("sbc-0001");
    expect(parsed.level).toBe(2);
    expect(parsed.titleC).toBe("一個好高嘅人");
    expect(parsed.titleE).toBe("A very tall man");
    expect(parsed.author).toBe("Cornelius Gulere");
    expect(parsed.illustrator).toBe("Catherine Groenewald");
    expect(parsed.translator).toBe("dohliam");
    expect(parsed.narrator).toBe("Zoe Lam");
    expect(parsed.license).toBe("CC BY-NC 3.0");
    expect(parsed.pages).toEqual([
      {
        pg: 1,
        c: "一個好高嘅人",
        swc: "一個很高的人",
        e: "A very tall man",
      },
      {
        pg: 2,
        c: "佢好高。",
        swc: "他很高。",
        e: 'He is "very" tall.',
      },
    ]);
    expect(buildSbcAttribs(parsed)).toBe(
      "Storybooks Canada / African Storybook · Text: Cornelius Gulere · Illustrations: Catherine Groenewald · Translation: dohliam · Audio: Zoe Lam",
    );
  });

  it("handles minimal HTML fallbacks cleanly", () => {
    const minimal = parseSbcStoryHtml("0099", "<h1>標題</h1>");
    expect(minimal.titleC).toBe("標題");
    expect(minimal.level).toBe(1);
    expect(minimal.license).toBe("CC BY 4.0");
    expect(buildSbcAttribs(minimal)).toBe(
      "Storybooks Canada / African Storybook",
    );
    expect(parseSbcLicense("no license")).toBe("CC BY 4.0");
    expect(parseSbcStoryHtml("0100", "<div></div>").titleC).toBe("");
    expect(isPureCjk("啦。")).toBe(false);
    expect(isPureCjk("好")).toBe(true);
  });

  it("scores CC-Canto multi-entry senses, strips tags, and skips bad compounds", () => {
    const preferred = new Map<string, string>([
      ["南", "naam4"],
      ["好", "hou2"],
    ]);
    const cccanto = parseCcCantoLines(
      [
        "# comment",
        "",
        "invalid line",
        "南 南 [nan2] {naa1} /used as part of the word for 'namo'/",
        "南 南 [nan2] {naam4} /south/",
        "南 南 [nan2] {naam4} /surname Nan/",
        "方 方 [fang1] {fong1} /(noun) Chinese surname/",
        "方 方 [fang1] {fong1} /square/direction/",
        "好 好 [hao4] {hou3} /to be fond of [colloquial]/",
        "好 好 [hao3] {hou2} /CL:個/(adj) good; well [written and colloquial]/",
        "間房 间房 [jian1 fang2] {gaan3 fong2} /to partition a room/",
        "啦。 啦。 [la1] {laa1} /dirty punctuation/",
      ].join("\n"),
      preferred,
    );
    expect(cccanto.get("南")).toEqual({ jp: "naam4", gloss: "south" });
    expect(cccanto.get("方")).toEqual({ jp: "fong1", gloss: "square" });
    expect(cccanto.get("好")).toEqual({ jp: "hou2", gloss: "good; well" });
    expect(cccanto.has("間房")).toBe(false);
    expect(cccanto.has("啦。")).toBe(false);

    expect(cleanDictGloss("CL:個/variant of X")).toBe("CL:個");
    expect(cleanDictGloss("[colloquial]")).toBe("");
    expect(cleanDictGloss("")).toBe("");

    const readings = parseCantoReadingsLines(
      [
        "# comment",
        "bad",
        "A A [A] {ei1}",
        "一個 一个 [yi1 ge4] {jat1 go3}",
        "响 响 [xiang3] {hoeng2}",
        "响 响 [xiang3] {hoeng3}",
      ].join("\n"),
    );
    expect(readings.size).toBe(1);
    expect(readings.get("响")).toBe("hoeng2");
    expect(EXTRA_CANTO_ENTRIES["响"]?.jp).toBe("hoeng2");
  });

  it("extracts a pure-CJK HBL word dictionary directly from HBL story details", () => {
    const detail: StoryDetail = {
      id: "00001",
      order: 1,
      level: 1,
      titleC: "好",
      titleE: "Good",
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
          c: "好啦。",
          e: "Okay.",
          verifTransl: true,
          tokens: [
            { c: "好", jp: "hou2", e: "good", w: "好" },
            { c: "好", jp: "hou2", e: "very", w: "好" },
            { c: "好", jp: "hou2", e: "good", w: "好" },
            { c: "去", jp: "heoi3", e: "leave", w: "去" },
            { c: "去", jp: "heoi3", e: "go", w: "去" },
            { c: "啦。", jp: "laa1", e: "part.", w: "啦。" },
            { c: "俾我", jp: "bei2 ngo5", e: "give me", w: "俾我" },
            { c: "。", jp: "", e: "" },
          ],
        },
      ],
    };
    const hblDict = buildHblWordDict([detail]);
    expect(hblDict.get("好")).toEqual({ jp: "hou2", gloss: "good" });
    expect(hblDict.get("去")).toEqual({ jp: "heoi3", gloss: "go" });
    expect(hblDict.has("啦。")).toBe(false);
    expect(hblDict.has("俾我")).toBe(false);
  });

  it("tokenizes Cantonese sentences within pure-CJK runs without absorbing punctuation", () => {
    const dict = new Map<string, CantoDictEntry>([
      ["一個", { jp: "jat1 go3", gloss: "one" }],
      ["好", { jp: "hou2", gloss: "very" }],
      ["高", { jp: "gou1", gloss: "tall" }],
      ["嘅", { jp: "ge3", gloss: "" }],
      ["啦。", { jp: "laa1", gloss: "dirty" }],
    ]);
    const charJp = new Map<string, string>([
      ["人", "jan4"],
      ["啦", "laa1"],
    ]);

    const tokens = tokenizeCantoneseSentence("一個好高嘅人啦！ ", dict, charJp);
    expect(tokens).toEqual([
      { c: "一個", jp: "jat1 go3", e: "one", w: "一個" },
      { c: "好", jp: "hou2", e: "very", w: "好" },
      { c: "高", jp: "gou1", e: "tall", w: "高" },
      { c: "嘅", jp: "ge3", e: "" },
      { c: "人", jp: "jan4", e: "" },
      { c: "啦", jp: "laa1", e: "" },
      { c: "！", jp: "", e: "" },
    ]);

    expect(tokenizeCantoneseSentence("  𪜀", dict, charJp)).toEqual([
      { c: "𪜀", jp: "", e: "" },
    ]);
  });

  it("builds StoryIndexItem and StoryDetail records with core word filtering", () => {
    const parsed = parseSbcStoryHtml("0001", SAMPLE_HTML);
    parsed.pages[0]!.swc = "";
    const dict = new Map<string, CantoDictEntry>([
      ["一個", { jp: "jat1 go3", gloss: "one" }],
      ["佢", { jp: "keoi5", gloss: "he" }],
      ["好", { jp: "hou2", gloss: "very" }],
      ["高", { jp: "gou1", gloss: "tall" }],
    ]);
    const { indexItem, detail } = buildSbcStoryRecord(
      parsed,
      42,
      dict,
      new Map(),
      new Set(["佢", "好"]),
    );
    expect(indexItem.id).toBe("sbc-0001");
    expect(indexItem.order).toBe(42);
    expect(indexItem.source).toBe("sbc");
    expect(indexItem.license).toBe("CC BY-NC 3.0");
    expect(indexItem.hasSwc).toBe(true);
    expect(indexItem.top1000Ids).toEqual(["好", "佢"]);
    expect(detail.sentences[0]?.swc).toBeUndefined();
    expect(detail.sentences[1]?.swc).toBe("他很高。");
  });
});
