import { describe, it, expect } from "vitest";
import {
  applySrsReview,
  markStoryCompleted,
  toggleSavedWord,
  toggleSkippedWord,
  unmarkStoryCompleted,
  updateUserSettings,
} from "./state-modifiers.js";
import { createEmptyAppState } from "./sync.js";

describe("state-modifiers", () => {
  it("marks and unmarks stories as completed and applies skipped core words", () => {
    let s = createEmptyAppState(0);
    s = toggleSavedWord(s, "好", 10);
    expect(s.savedWords).toEqual(["好"]);

    s = markStoryCompleted(s, "00001", ["好"], 20);
    expect(s.completedStories).toEqual(["00001"]);
    expect(s.skippedWords).toEqual(["好"]);
    expect(s.savedWords).toEqual([]);
    expect(s.updatedAt).toBe(20);

    // Idempotent when already completed
    const sAgain = markStoryCompleted(s, "00001", undefined, 30);
    expect(sAgain.completedStories).toEqual(["00001"]);

    const sDefaultNow = markStoryCompleted(s, "00002");
    expect(sDefaultNow.completedStories).toEqual(["00001", "00002"]);

    const sUnmarked = unmarkStoryCompleted(sDefaultNow, "00001", 40);
    expect(sUnmarked.completedStories).toEqual(["00002"]);
    expect(unmarkStoryCompleted(sUnmarked, "00002").completedStories).toEqual(
      [],
    );
  });

  it("toggles saved and skipped words cleanly", () => {
    let s = createEmptyAppState();
    s = toggleSkippedWord(s, "我", 10);
    expect(s.skippedWords).toEqual(["我"]);
    s = toggleSavedWord(s, "我", 20);
    expect(s.savedWords).toEqual(["我"]);
    expect(s.skippedWords).toEqual([]);
    s = toggleSavedWord(s, "我");
    expect(s.savedWords).toEqual([]);

    s = toggleSavedWord(s, "好", 25);
    s = toggleSkippedWord(s, "好");
    expect(s.skippedWords).toEqual(["好"]);
    expect(s.savedWords).toEqual([]);
    s = toggleSkippedWord(s, "好", 30);
    expect(s.skippedWords).toEqual([]);
  });

  it("applies SRS review and updates settings", () => {
    let s = createEmptyAppState();
    s = toggleSkippedWord(s, "買嘢", 10);
    s = applySrsReview(s, "買嘢", "good", 100, 50);
    expect(s.srs["買嘢"]?.due).toBe(101);
    expect(s.skippedWords).toEqual([]);

    s = applySrsReview(s, "買嘢", "good", 101);
    expect(s.srs["買嘢"]?.interval).toBe(3);

    s = updateUserSettings(s, { dailySessionSize: 30 }, 60);
    expect(s.settings.dailySessionSize).toBe(30);
    expect(
      updateUserSettings(s, { blindListen: true }).settings.blindListen,
    ).toBe(true);
  });
});
