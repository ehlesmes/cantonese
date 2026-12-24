import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  APP_STATE_STORAGE_KEY,
  clearAppState,
  exportAppStateJson,
  getAppState,
  parseImportedAppStateJson,
  saveAppState,
} from "./storage.js";
import { createEmptyAppState } from "../../utils/sync.js";

describe("sys/storage", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {});
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns empty defaults when SSR (no window) or storage is empty/malformed", () => {
    vi.stubGlobal("window", undefined);
    expect(getAppState().completedStories).toEqual([]);
    expect(saveAppState(createEmptyAppState())).toBe(false);
    clearAppState();

    vi.stubGlobal("window", {});
    expect(getAppState().completedStories).toEqual([]);

    localStorage.setItem(APP_STATE_STORAGE_KEY, "[]");
    expect(getAppState().completedStories).toEqual([]);

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem(APP_STATE_STORAGE_KEY, "{bad-json");
    expect(getAppState().completedStories).toEqual([]);
    expect(errSpy).toHaveBeenCalled();
  });

  it("saves, reads, clears, exports, and parses AppState", () => {
    const state = createEmptyAppState(500);
    state.completedStories = ["00001"];
    state.savedWords = ["買嘢"];
    state.skippedWords = ["好"];
    state.srs["我"] = {
      interval: 3,
      ease: 2.5,
      reps: 2,
      lapses: 0,
      due: 20010,
      lastReviewed: 20007,
    };

    expect(saveAppState(state)).toBe(true);
    const loaded = getAppState();
    expect(loaded.completedStories).toEqual(["00001"]);
    expect(loaded.srs["我"]).toEqual(state.srs["我"]);
    expect(loaded.updatedAt).toBe(500);

    // Handle partial/non-object fields inside stored JSON
    localStorage.setItem(
      APP_STATE_STORAGE_KEY,
      JSON.stringify({
        completedStories: ["00001", 123],
        srs: {
          bad: "x",
          zero: {},
        },
        savedWords: "not-array",
        skippedWords: null,
        updatedAt: "bad",
      }),
    );
    const partial = getAppState();
    expect(partial.completedStories).toEqual(["00001"]);
    expect(partial.srs["zero"]).toEqual({
      interval: 0,
      ease: 2.5,
      reps: 0,
      lapses: 0,
      due: 0,
      lastReviewed: 0,
    });
    expect(partial.srs["bad"]).toBeUndefined();
    expect(partial.updatedAt).toBe(0);

    // Non-object srs field
    localStorage.setItem(
      APP_STATE_STORAGE_KEY,
      JSON.stringify({ srs: ["not-obj"] }),
    );
    expect(getAppState().srs).toEqual({});

    clearAppState();
    expect(localStorage.getItem(APP_STATE_STORAGE_KEY)).toBeNull();

    const json = exportAppStateJson(state);
    expect(parseImportedAppStateJson(json)?.completedStories).toEqual([
      "00001",
    ]);
    expect(parseImportedAppStateJson("{}")?.settings.dailySessionSize).toBe(25);
    expect(parseImportedAppStateJson("[]")).toBeNull();
    expect(parseImportedAppStateJson("bad")).toBeNull();
  });

  it("handles localStorage.setItem errors gracefully", () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const origSet = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error("quota");
    };
    expect(saveAppState(createEmptyAppState())).toBe(false);
    expect(errSpy).toHaveBeenCalled();
    localStorage.setItem = origSet;
  });
});
