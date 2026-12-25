import { describe, expect, it } from "vitest";
import {
  buildSbcAttribs,
  buildSbcStoryRecord,
  cleanDictGloss,
  EXTRA_CANTO_ENTRIES,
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
  });

  it("parses CC-Canto and single-char reading dictionaries cleanly", () => {
    const cccanto = parseCcCantoLines(
      [
        "# comment",
        "",
        "invalid line",
        "好 好 [hao3] {hou2} /CL:個/(adj) good; well/",
        "好 好 [hao4] {hou3} /duplicate ignored/",
        "叉 叉 [cha1] {caa1} /variant of X/fork/",
      ].join("\n"),
    );
    expect(cccanto.get("好")).toEqual({ jp: "hou2", gloss: "good; well" });
    expect(cccanto.get("叉")).toEqual({ jp: "caa1", gloss: "fork" });

    expect(cleanDictGloss("CL:個/variant of X")).toBe("CL:個");
    expect(cleanDictGloss("(verb)")).toBe("(verb)");
    expect(cleanDictGloss("")).toBe("");

    const readings = parseCantoReadingsLines(
      [
        "# comment",
        "bad",
        "一個 一个 [yi1 ge4] {jat1 go3}",
        "响 响 [xiang3] {hoeng2}",
        "响 响 [xiang3] {hoeng3}",
      ].join("\n"),
    );
    expect(readings.size).toBe(1);
    expect(readings.get("响")).toBe("hoeng2");
    expect(EXTRA_CANTO_ENTRIES["响"]?.jp).toBe("hoeng2");
  });

  it("tokenizes Cantonese sentences with greedy longest match and char fallbacks", () => {
    const dict = new Map<string, CantoDictEntry>([
      ["一個", { jp: "jat1 go3", gloss: "one" }],
      ["好", { jp: "hou2", gloss: "very" }],
      ["高", { jp: "gou1", gloss: "tall" }],
      ["嘅", { jp: "ge3", gloss: "" }],
    ]);
    const charJp = new Map<string, string>([["人", "jan4"]]);

    const tokens = tokenizeCantoneseSentence("一個好高嘅人！ ", dict, charJp);
    expect(tokens).toEqual([
      { c: "一個", jp: "jat1 go3", e: "one", w: "一個" },
      { c: "好", jp: "hou2", e: "very", w: "好" },
      { c: "高", jp: "gou1", e: "tall", w: "高" },
      { c: "嘅", jp: "ge3", e: "" },
      { c: "人", jp: "jan4", e: "" },
      { c: "！", jp: "", e: "" },
    ]);

    // Unknown char without reading or spaces only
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
