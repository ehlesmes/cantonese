import { describe, it, expect } from "vitest";
import { filterStories, filterVocabEntries } from "./vocab-filter.js";
import { createEmptyAppState } from "./sync.js";
import type { StoryIndexItem, VocabEntry } from "../types/index.js";

const stories: StoryIndexItem[] = [
  {
    id: "00001",
    order: 1,
    level: 1,
    titleC: "買嘢",
    titleE: "Shopping",
    adult: false,
    verifTransl: true,
    hasSwc: false,
    sentenceCount: 5,
    wordIds: ["買嘢"],
    top1000Ids: ["買嘢"],
    hblUrl: "",
    attribs: "",
  },
  {
    id: "00037",
    order: 2,
    level: 3,
    titleC: "望",
    titleE: "What A Coincidence",
    adult: true,
    verifTransl: false,
    hasSwc: false,
    sentenceCount: 10,
    wordIds: ["望"],
    top1000Ids: [],
    hblUrl: "",
    attribs: "",
  },
];

const vocab: VocabEntry[] = [
  {
    id: "買嘢",
    rank: 50,
    isCore: true,
    jp: "maai5 je5",
    gloss: "shopping",
    altGlosses: ["buy things"],
    storyCount: 10,
    examples: [],
  },
  {
    id: "望",
    rank: 1500,
    isCore: false,
    jp: "mong6",
    gloss: "look at",
    altGlosses: ["gaze"],
    storyCount: 3,
    examples: [],
  },
];

describe("vocab-filter utilities", () => {
  it("filters stories by level, adult, verified, completed, and query", () => {
    expect(
      filterStories(stories, [], {
        level: 1,
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "",
      }).map((s) => s.id),
    ).toEqual(["00001"]);

    expect(
      filterStories(stories, [], {
        level: "all",
        adultOnly: true,
        verifiedOnly: false,
        hideCompleted: false,
        query: "",
      }).map((s) => s.id),
    ).toEqual(["00037"]);

    expect(
      filterStories(stories, [], {
        level: "all",
        adultOnly: false,
        verifiedOnly: true,
        hideCompleted: false,
        query: "",
      }).map((s) => s.id),
    ).toEqual(["00001"]);

    expect(
      filterStories(stories, ["00001"], {
        level: "all",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: true,
        query: "",
      }).map((s) => s.id),
    ).toEqual(["00037"]);

    expect(
      filterStories(stories, [], {
        level: "all",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "coincidence",
      }).map((s) => s.id),
    ).toEqual(["00037"]);

    expect(
      filterStories(stories, [], {
        level: "all",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "買",
      }).map((s) => s.id),
    ).toEqual(["00001"]);

    expect(
      filterStories(stories, [], {
        level: "all",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "00037",
      }).map((s) => s.id),
    ).toEqual(["00037"]);

    expect(
      filterStories(stories, [], {
        level: "all",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "nomatch",
      }),
    ).toEqual([]);

    const mixed: StoryIndexItem[] = [
      stories[0]!,
      { ...stories[1]!, id: "sbc-0001", source: "sbc" },
    ];
    expect(
      filterStories(mixed, [], {
        level: "all",
        source: "sbc",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "",
      }).map((s) => s.id),
    ).toEqual(["sbc-0001"]);
    expect(
      filterStories(mixed, [], {
        level: "all",
        source: "hbl",
        adultOnly: false,
        verifiedOnly: false,
        hideCompleted: false,
        query: "",
      }).map((s) => s.id),
    ).toEqual(["00001"]);
  });

  it("filters vocab by scope, mastery status, and query", () => {
    const state = createEmptyAppState();
    state.completedStories = ["00001"];
    state.savedWords = ["望"];

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "core",
        status: "all",
        query: "",
      }).map((r) => r.entry.id),
    ).toEqual(["買嘢"]);

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "saved",
        status: "waiting",
        query: "gaze",
      }).map((r) => r.entry.id),
    ).toEqual(["望"]);

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "all",
        status: "all",
        query: "maai5",
      }).map((r) => r.entry.id),
    ).toEqual(["買嘢"]);

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "all",
        status: "all",
        query: "買嘢",
      }).map((r) => r.entry.id),
    ).toEqual(["買嘢"]);

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "all",
        status: "all",
        query: "shopping",
      }).map((r) => r.entry.id),
    ).toEqual(["買嘢"]);

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "all",
        status: "mastered",
        query: "",
      }),
    ).toEqual([]);

    expect(
      filterVocabEntries(vocab, stories, state, {
        scope: "all",
        status: "all",
        query: "zzz",
      }),
    ).toEqual([]);
  });
});
