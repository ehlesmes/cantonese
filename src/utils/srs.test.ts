import { describe, it, expect } from "vitest";
import {
  buildDailyReviewQueue,
  countReviewSummary,
  getEpochDay,
  getUnlockedWordIds,
  getWordStatus,
  gradeSrsCard,
  isCardMastered,
  pickBestExampleForUser,
} from "./srs.js";
import { createEmptyAppState } from "./sync.js";
import type { StoryIndexItem, VocabEntry } from "../types/index.js";

const mockStories: StoryIndexItem[] = [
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
    wordIds: ["我", "好", "買嘢"],
    top1000Ids: ["我", "好"],
    hblUrl: "",
    attribs: "",
  },
  {
    id: "00002",
    order: 2,
    level: 1,
    titleC: "返工",
    titleE: "Work",
    adult: true,
    verifTransl: true,
    hasSwc: false,
    sentenceCount: 5,
    wordIds: ["我", "返工"],
    top1000Ids: ["我", "返工"],
    hblUrl: "",
    attribs: "",
  },
];

const mockVocab: VocabEntry[] = [
  {
    id: "我",
    rank: 1,
    isCore: true,
    jp: "ngo5",
    gloss: "I",
    altGlosses: [],
    storyCount: 2,
    examples: [
      {
        storyId: "00001",
        storyOrder: 1,
        sent: 1,
        c: "我買嘢。",
        jp: "ngo5 maai5 je5",
        e: "I shop.",
      },
      {
        storyId: "00002",
        storyOrder: 2,
        sent: 1,
        c: "我返工。",
        jp: "ngo5 faan1 gung1",
        e: "I go to work.",
      },
    ],
  },
  {
    id: "好",
    rank: 2,
    isCore: true,
    jp: "hou2",
    gloss: "good",
    altGlosses: ["very"],
    storyCount: 1,
    examples: [],
  },
  {
    id: "返工",
    rank: 3,
    isCore: true,
    jp: "faan1 gung1",
    gloss: "go to work",
    altGlosses: [],
    storyCount: 1,
    examples: [
      {
        storyId: "00002",
        storyOrder: 2,
        sent: 1,
        c: "我返工。",
        jp: "ngo5 faan1 gung1",
        e: "I go to work.",
      },
    ],
  },
  {
    id: "買嘢",
    rank: 1200,
    isCore: false,
    jp: "maai5 je5",
    gloss: "shopping",
    altGlosses: [],
    storyCount: 1,
    examples: [
      {
        storyId: "00001",
        storyOrder: 1,
        sent: 1,
        c: "我買嘢。",
        jp: "ngo5 maai5 je5",
        e: "I shop.",
      },
    ],
  },
];

describe("srs engine", () => {
  it("computes epoch day deterministically", () => {
    expect(getEpochDay(0)).toBe(0);
    expect(getEpochDay(86_400_000 * 10 + 5000)).toBe(10);
    expect(getEpochDay()).toBeGreaterThan(19000);
  });

  it("grades cards across all SM-2 ratings and progression steps", () => {
    const day = 20000;
    const c1 = gradeSrsCard(undefined, "good", day);
    expect(c1).toEqual({
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: day + 1,
      lastReviewed: day,
    });

    const c2 = gradeSrsCard(c1, "good", day + 1);
    expect(c2.interval).toBe(3);
    expect(c2.reps).toBe(2);

    const c3 = gradeSrsCard(c2, "good", day + 4);
    expect(c3.interval).toBe(8);
    expect(c3.reps).toBe(3);

    const cHardNew = gradeSrsCard(undefined, "hard", day);
    expect(cHardNew.interval).toBe(1);
    expect(cHardNew.ease).toBe(2.35);

    const cHardExisting = gradeSrsCard(c3, "hard", day + 12);
    expect(cHardExisting.interval).toBe(10);

    const cEasyNew = gradeSrsCard(undefined, "easy", day);
    expect(cEasyNew.interval).toBe(4);
    expect(cEasyNew.ease).toBe(2.65);

    const cEasyExisting = gradeSrsCard(c3, "easy", day + 12);
    expect(cEasyExisting.interval).toBe(26);
    expect(isCardMastered(cEasyExisting)).toBe(true);

    const cAgain = gradeSrsCard(cEasyExisting, "again", day + 38);
    expect(cAgain.reps).toBe(0);
    expect(cAgain.lapses).toBe(1);
    expect(cAgain.interval).toBe(1);
    expect(isCardMastered(cAgain)).toBe(false);
    expect(isCardMastered(undefined)).toBe(false);
  });

  it("unlocks core words from completed stories, saved words, and unlockAll mode", () => {
    const state = createEmptyAppState();
    state.completedStories = ["00001"];
    state.savedWords = ["買嘢", "好"];
    state.skippedWords = ["好"];
    state.srs["返工"] = gradeSrsCard(undefined, "good", 100);
    state.srs["好"] = gradeSrsCard(undefined, "good", 100);

    const unlocked = getUnlockedWordIds(mockStories, state, mockVocab);
    expect(unlocked.has("我")).toBe(true);
    expect(unlocked.has("買嘢")).toBe(true);
    expect(unlocked.has("返工")).toBe(true);
    expect(unlocked.has("好")).toBe(false);

    // Unseen non-unlocked word is omitted from queue
    const partialState = createEmptyAppState();
    partialState.completedStories = ["00001"];
    const partialQueue = buildDailyReviewQueue(
      mockVocab,
      mockStories,
      partialState,
      100,
      10,
    );
    expect(partialQueue.map((q) => q.word.id)).toEqual(["我", "好"]);

    expect(getWordStatus("好", state, unlocked)).toBe("skipped");
    expect(getWordStatus("返工", state, unlocked)).toBe("learning");
    expect(getWordStatus("我", state, unlocked)).toBe("waiting");
    expect(getWordStatus("未知", state, unlocked)).toBe("unseen");

    state.srs["返工"] = {
      interval: 20,
      ease: 2.5,
      reps: 3,
      lapses: 0,
      due: 120,
      lastReviewed: 100,
    };
    expect(getWordStatus("返工", state, unlocked)).toBe("mastered");

    // All stories completed unlocks all non-skipped vocab
    state.completedStories = ["00001", "00002"];
    const allUnlocked = getUnlockedWordIds(mockStories, state, mockVocab);
    expect(allUnlocked.has("買嘢")).toBe(true);
    expect(allUnlocked.has("好")).toBe(false);

    // Explicit unlockAllVocab setting
    const state2 = createEmptyAppState();
    state2.settings.unlockAllVocab = true;
    expect(getUnlockedWordIds(mockStories, state2, mockVocab).size).toBe(4);
  });

  it("picks examples from completed stories when available", () => {
    expect(pickBestExampleForUser(mockVocab[1]!, new Set())).toBeNull();
    expect(
      pickBestExampleForUser(mockVocab[0]!, new Set(["00002"]))?.storyId,
    ).toBe("00002");
    expect(pickBestExampleForUser(mockVocab[0]!, new Set())?.storyId).toBe(
      "00001",
    );
  });

  it("builds calm capped daily review queue prioritizing overdue then new", () => {
    const state = createEmptyAppState();
    state.completedStories = ["00001", "00002"];
    state.skippedWords = ["買嘢"];
    state.srs["我"] = {
      interval: 5,
      ease: 2.5,
      reps: 2,
      lapses: 0,
      due: 98,
      lastReviewed: 93,
    };
    state.srs["好"] = {
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 100,
      lastReviewed: 99,
    };

    const queue = buildDailyReviewQueue(mockVocab, mockStories, state, 100, 1);
    expect(queue.map((q) => q.word.id)).toEqual(["我"]);
    expect(queue.every((q) => q.kind === "due")).toBe(true);

    const queueTwo = buildDailyReviewQueue(
      mockVocab,
      mockStories,
      state,
      100,
      2,
    );
    expect(queueTwo.map((q) => q.word.id)).toEqual(["我", "好"]);

    const queueAll = buildDailyReviewQueue(
      mockVocab,
      mockStories,
      state,
      100,
      10,
    );
    expect(queueAll.map((q) => q.word.id)).toEqual(["我", "好", "返工"]);
    expect(queueAll[2]!.kind).toBe("new");

    // Test limit stopping during waitingItems loop & non-due card exclusion
    state.srs["我"]!.due = 105;
    state.srs["好"]!.due = 105;
    const oneNew = buildDailyReviewQueue(mockVocab, mockStories, state, 100, 1);
    expect(oneNew.map((q) => q.word.id)).toEqual(["返工"]);

    // Test tie-breakers (same overdue, different interval; same overdue & interval, different rank)
    state.srs["我"]!.due = 100;
    state.srs["我"]!.interval = 3;
    state.srs["好"]!.due = 100;
    state.srs["好"]!.interval = 1;
    const byInterval = buildDailyReviewQueue(
      mockVocab,
      mockStories,
      state,
      100,
    );
    expect(byInterval.map((q) => q.word.id)).toEqual(["好", "我", "返工"]);

    state.srs["我"]!.interval = 1;
    const byRank = buildDailyReviewQueue(mockVocab, mockStories, state, 100);
    expect(byRank.map((q) => q.word.id)).toEqual(["我", "好", "返工"]);

    // Test multiple waiting items sorting by rank
    const fresh = createEmptyAppState();
    fresh.settings.unlockAllVocab = true;
    const reversedVocab = [...mockVocab].reverse();
    const freshQueue = buildDailyReviewQueue(
      reversedVocab,
      mockStories,
      fresh,
      100,
      2,
    );
    expect(freshQueue.map((q) => q.word.id)).toEqual(["我", "好"]);
  });

  it("summarizes due, waiting, learning, mastered, and core counts", () => {
    const state = createEmptyAppState();
    state.completedStories = ["00001"];
    state.skippedWords = ["返工"];
    state.srs["我"] = {
      interval: 20,
      ease: 2.5,
      reps: 3,
      lapses: 0,
      due: 99,
      lastReviewed: 79,
    };
    state.srs["買嘢"] = {
      interval: 20,
      ease: 2.5,
      reps: 2,
      lapses: 0,
      due: 105,
      lastReviewed: 85,
    };
    state.srs["好"] = {
      interval: 2,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 105,
      lastReviewed: 103,
    };

    const summary = countReviewSummary(mockVocab, mockStories, state, 100);
    expect(summary).toEqual({
      dueCount: 1,
      waitingCount: 0,
      learningCount: 1,
      masteredCount: 2,
      coreMasteredCount: 1,
      coreUnlockedCount: 2,
    });

    // Also cover waitingCount++ and unseen non-core word
    const stateWaiting = createEmptyAppState();
    stateWaiting.completedStories = ["00001"];
    const summaryWaiting = countReviewSummary(
      mockVocab,
      mockStories,
      stateWaiting,
      100,
    );
    expect(summaryWaiting.waitingCount).toBe(2);
    expect(summaryWaiting.coreUnlockedCount).toBe(2);
  });
});
