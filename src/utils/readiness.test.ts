import { describe, it, expect } from "vitest";
import {
  calculateStoryReadiness,
  getNewCoreWordsForStory,
  getStoryAudioUrl,
  isWordKnownForReadiness,
  pickNextRecommendedStory,
} from "./readiness.js";
import { createEmptyAppState } from "./sync.js";
import { AUDIO_BASE_URL, type StoryIndexItem } from "../types/index.js";

const stories: StoryIndexItem[] = [
  {
    id: "00001",
    order: 1,
    level: 1,
    titleC: "一",
    titleE: "One",
    adult: false,
    verifTransl: true,
    hasSwc: false,
    sentenceCount: 3,
    wordIds: ["我", "好", "食", "包"],
    top1000Ids: ["我", "好"],
    hblUrl: "",
    attribs: "",
  },
  {
    id: "00002",
    order: 2,
    level: 1,
    titleC: "二",
    titleE: "Two",
    adult: false,
    verifTransl: true,
    hasSwc: false,
    sentenceCount: 0,
    wordIds: [],
    top1000Ids: [],
    hblUrl: "",
    attribs: "",
  },
];

describe("readiness utilities", () => {
  it("evaluates known words and story readiness percentage", () => {
    const state = createEmptyAppState();
    state.srs["我"] = {
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 101,
      lastReviewed: 100,
    };
    state.srs["好"] = {
      interval: 1,
      ease: 2.3,
      reps: 0,
      lapses: 1,
      due: 101,
      lastReviewed: 100,
    };
    state.skippedWords = ["食"];

    expect(isWordKnownForReadiness("我", state)).toBe(true);
    expect(isWordKnownForReadiness("好", state)).toBe(false);
    expect(isWordKnownForReadiness("食", state)).toBe(true);
    expect(isWordKnownForReadiness("包", state)).toBe(false);

    const rFresh = calculateStoryReadiness(stories[0]!, createEmptyAppState());
    expect(rFresh.unseenCoreCount).toBe(2);
    expect(rFresh.readinessPct).toBe(0);

    const r1 = calculateStoryReadiness(stories[0]!, state);
    expect(r1).toEqual({
      storyId: "00001",
      totalWords: 4,
      knownWords: 2,
      unseenCoreCount: 0,
      readinessPct: 50,
    });

    const rEmpty = calculateStoryReadiness(stories[1]!, state);
    expect(rEmpty.readinessPct).toBe(100);
  });

  it("picks next uncompleted story and lists new core words", () => {
    const state = createEmptyAppState();
    expect(pickNextRecommendedStory(stories, state)?.id).toBe("00001");
    expect(getNewCoreWordsForStory(stories[0]!, state)).toEqual(["我", "好"]);

    state.completedStories = ["00001"];
    state.skippedWords = ["我"];
    expect(pickNextRecommendedStory(stories, state)?.id).toBe("00002");
    expect(getNewCoreWordsForStory(stories[0]!, state)).toEqual(["好"]);

    // Already-unlocked waiting words and saved words are excluded
    const freshWithUnlocked = createEmptyAppState();
    freshWithUnlocked.savedWords = ["我"];
    const unlockedSet = new Set(["好"]);
    expect(
      getNewCoreWordsForStory(stories[0]!, freshWithUnlocked, unlockedSet),
    ).toEqual([]);
    expect(
      calculateStoryReadiness(stories[0]!, freshWithUnlocked, unlockedSet)
        .unseenCoreCount,
    ).toBe(0);

    state.completedStories = ["00001", "00002"];
    expect(pickNextRecommendedStory(stories, state)).toBeNull();
  });

  it("formats zero-padded story audio URLs", () => {
    expect(getStoryAudioUrl("00001", 3)).toBe(`${AUDIO_BASE_URL}/00001/03.mp3`);
    expect(getStoryAudioUrl("00208", 42, "https://example.com")).toBe(
      "https://example.com/00208/42.mp3",
    );
  });
});
