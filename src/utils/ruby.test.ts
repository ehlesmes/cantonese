import { describe, expect, it } from "vitest";
import type { StoryToken } from "../types/index.js";
import { groupSentenceTokens, pairRubySegments } from "./ruby.js";

describe("utils/ruby", () => {
  it("pairs characters 1:1 with Jyutping syllables and handles mixed or irregular tokens", () => {
    expect(pairRubySegments("搞笑", "gaau2 siu3")).toEqual([
      { base: "搞", rt: "gaau2" },
      { base: "笑", rt: "siu3" },
    ]);
    expect(pairRubySegments("講古仔", "gong2 gu2 zai2")).toEqual([
      { base: "講", rt: "gong2" },
      { base: "古", rt: "gu2" },
      { base: "仔", rt: "zai2" },
    ]);
    // Mixed ASCII + CJK where CJK count matches syllables
    expect(pairRubySegments("A仔", "zai2")).toEqual([
      { base: "A", rt: "" },
      { base: "仔", rt: "zai2" },
    ]);
    // Irregular syllable count falls back to single combined unit
    expect(pairRubySegments("好", "hou2 hou3")).toEqual([
      { base: "好", rt: "hou2 hou3" },
    ]);
    // Empty Jyutping returns bare base
    expect(pairRubySegments("。", "")).toEqual([{ base: "。", rt: "" }]);
  });

  it("groups opening and closing punctuation with adjacent words to prevent orphan wraps", () => {
    const tokens: StoryToken[] = [
      { c: "隻", jp: "zek3", e: "cl", w: "隻" },
      { c: "雞", jp: "gai1", e: "chicken", w: "雞" },
      { c: "「", jp: "", e: "" },
      { c: "咯咯", jp: "gok4 gok4", e: "cluck", w: "咯咯" },
      { c: "」", jp: "", e: "" },
      { c: "叫", jp: "giu3", e: "call", w: "叫" },
      { c: "。", jp: "", e: "" },
    ];
    const clusters = groupSentenceTokens(tokens);
    expect(
      clusters.map((cl) => cl.map((x) => `${x.index}:${x.token.c}`)),
    ).toEqual([
      ["0:隻"],
      ["1:雞"],
      ["2:「", "3:咯咯", "4:」"],
      ["5:叫", "6:。"],
    ]);

    // Edge cases: leading trailing-punct with no prior cluster, and trailing opening-punct
    const edge: StoryToken[] = [
      { c: "。", jp: "", e: "" },
      { c: "「", jp: "", e: "" },
    ];
    expect(
      groupSentenceTokens(edge).map((cl) => cl.map((x) => x.token.c)),
    ).toEqual([["。"], ["「"]]);
  });
});
