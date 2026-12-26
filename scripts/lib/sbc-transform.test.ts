import { describe, expect, it } from "vitest";
import {
  buildSbcAttribs,
  buildSbcStoryRecordFromAnnotation,
  parseSbcLicense,
  parseSbcStoryHtml,
  validateSentenceTokens,
  type SbcStoryAnnotation,
} from "./sbc-transform.js";

const SAMPLE_HTML = `
<html><body>
<div class="columns" id="text01">
  <h1><span class="def">感情</span>
    <span class="l1">感情</span>
    <span class="l2">感情</span>
    <span class="l3">Feelings</span>
  </h1>
  <h3><a href="/storybooks-hongkong/stories/yue/level1">1級</a></h3>
</div>
<div id="text02" class="columns">
  <div class="column level1-txt l1"><h3>我心裡面感受到好多嘢。</h3></div>
  <div class="column level1-txt l2"><h3>我的心能感受到很多事情。</h3></div>
  <div class="column level1-txt l3"><h3>My heart feels a lot of things.</h3></div>
</div>
<div id="text03" class="columns">
  <div class="column level1-txt l1"><h3>   </h3></div>
</div>
<div id="colophon" class="columns">
  <h5><span class="colophon-heading">作者:</span> Clare Verbeek</h5>
  <h5><span class="colophon-heading">插圖:</span> Kathy Arbuckle</h5>
  <h5><span class="colophon-heading">譯文:</span> dohliam</h5>
  <h5><span class="colophon-heading">配音:</span> Zoe Lam</h5>
  <a rel="license" href="https://creativecommons.org/licenses/by-nc/3.0/deed.zh">CC</a>
</div>
</body></html>
`;

const SAMPLE_ANNOTATION: SbcStoryAnnotation = {
  id: "sbc-0030",
  sentences: [
    {
      sent: 1,
      tokens: [{ c: "感情", jp: "Gam2 Cing4", e: "feelings", w: "感情" }],
    },
    {
      sent: 2,
      tokens: [
        { c: "我", jp: "ngo5", e: "my", w: "我" },
        { c: "心", jp: "sam1", e: "heart", w: "心" },
        { c: "裡面", jp: "leoi5 min6", e: "inside", w: "裡面" },
        { c: "感受", jp: "gam2 sau6", e: "feel", w: "感受" },
        { c: "到", jp: "dou2", e: "(result: actually)", w: "到" },
        { c: "好多", jp: "hou2 do1", e: "a lot of", w: "好多" },
        { c: "嘢", jp: "je5", e: "things", w: "嘢" },
        { c: "。", jp: "", e: "" },
      ],
    },
  ],
};

describe("scripts/lib/sbc-transform", () => {
  it("parses Storybooks Canada HTML metadata, pages, and license", () => {
    const parsed = parseSbcStoryHtml("0030", SAMPLE_HTML);
    expect(parsed.id).toBe("sbc-0030");
    expect(parsed.level).toBe(1);
    expect(parsed.titleC).toBe("感情");
    expect(parsed.titleE).toBe("Feelings");
    expect(parsed.license).toBe("CC BY-NC 3.0");
    expect(buildSbcAttribs(parsed)).toBe(
      "Storybooks Canada / African Storybook · Text: Clare Verbeek · Illustrations: Kathy Arbuckle · Translation: dohliam · Audio: Zoe Lam",
    );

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

  it("validates hand-annotated tokens and rejects malformed entries", () => {
    const page = { pg: 1, c: "好！", swc: "", e: "Good!" };

    expect(
      validateSentenceTokens("sbc-0001", page, [
        { c: "好", jp: "Hou2", e: "good" },
        { c: "！", jp: "", e: "" },
      ]),
    ).toEqual([
      { c: "好", jp: "hou2", e: "good", w: "好" },
      { c: "！", jp: "", e: "" },
    ]);

    expect(() => validateSentenceTokens("sbc-0001", page, undefined)).toThrow(
      /missing hand-annotated tokens/,
    );

    expect(() =>
      validateSentenceTokens("sbc-0001", page, [
        { c: "好！", jp: "hou2", e: "good" },
      ]),
    ).toThrow(/contains non-CJK characters/);

    expect(() =>
      validateSentenceTokens("sbc-0001", page, [
        { c: "   ", jp: "", e: "" },
        { c: "好", jp: "hou2", e: "good" },
        { c: "！", jp: "", e: "" },
      ]),
    ).toThrow(/empty token/);

    expect(() =>
      validateSentenceTokens("sbc-0001", page, [
        { c: "好", jp: "qqq5", e: "good" },
        { c: "！", jp: "", e: "" },
      ]),
    ).toThrow(/invalid Jyutping/);

    expect(() =>
      validateSentenceTokens("sbc-0001", page, [
        { c: "好", jp: "hou2", e: "   " },
        { c: "！", jp: "", e: "" },
      ]),
    ).toThrow(/missing English gloss/);

    expect(() =>
      validateSentenceTokens("sbc-0001", page, [
        { c: "唔", jp: "m4", e: "not" },
        { c: "！", jp: "", e: "" },
      ]),
    ).toThrow(/token mismatch/);
  });

  it("builds StoryIndexItem and StoryDetail records directly from hand annotations", () => {
    const parsed = parseSbcStoryHtml("0030", SAMPLE_HTML);
    parsed.pages[0]!.swc = "";

    expect(() =>
      buildSbcStoryRecordFromAnnotation(
        parsed,
        { ...SAMPLE_ANNOTATION, id: "sbc-9999" },
        1,
        new Set(),
      ),
    ).toThrow(/annotation id mismatch/);

    expect(() =>
      buildSbcStoryRecordFromAnnotation(
        parsed,
        {
          id: "sbc-0030",
          sentences: [
            SAMPLE_ANNOTATION.sentences[0]!,
            SAMPLE_ANNOTATION.sentences[0]!,
          ],
        },
        1,
        new Set(),
      ),
    ).toThrow(/duplicate annotation/);

    expect(() =>
      buildSbcStoryRecordFromAnnotation(
        parsed,
        {
          id: "sbc-0030",
          sentences: [
            ...SAMPLE_ANNOTATION.sentences,
            { sent: 99, tokens: [{ c: "！", jp: "", e: "" }] },
          ],
        },
        1,
        new Set(),
      ),
    ).toThrow(/sentence count mismatch/);

    const { indexItem, detail } = buildSbcStoryRecordFromAnnotation(
      parsed,
      SAMPLE_ANNOTATION,
      23,
      new Set(["我", "好多", "嘢"]),
    );
    expect(indexItem.id).toBe("sbc-0030");
    expect(indexItem.order).toBe(23);
    expect(indexItem.source).toBe("sbc");
    expect(indexItem.license).toBe("CC BY-NC 3.0");
    expect(indexItem.hasSwc).toBe(true);
    expect(indexItem.top1000Ids).toEqual(["我", "好多", "嘢"]);
    expect(detail.sentences[0]?.swc).toBeUndefined();
    expect(detail.sentences[0]?.tokens[0]?.jp).toBe("gam2 cing4");
    expect(detail.sentences[1]?.swc).toBe("我的心能感受到很多事情。");
  });
});
