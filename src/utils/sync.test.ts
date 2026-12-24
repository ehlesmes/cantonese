import { describe, it, expect, vi, afterEach } from "vitest";
import {
  base64UrlToBytes,
  bytesToBase64Url,
  calculateMergeMetrics,
  createEmptyAppState,
  deserializeState,
  extractRTCToken,
  mergeStates,
  sanitizeSettings,
  serializeState,
} from "./sync.js";

describe("sync utilities", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sanitizes user settings with safe fallbacks", () => {
    expect(sanitizeSettings(null).dailySessionSize).toBe(25);
    expect(sanitizeSettings([]).playbackRate).toBe(1);
    expect(
      sanitizeSettings({
        dailySessionSize: 30,
        showJyutping: false,
        showEnglish: false,
        blindListen: true,
        showSwc: true,
        playbackRate: 0.75,
        unlockAllVocab: true,
      }),
    ).toEqual({
      dailySessionSize: 30,
      showJyutping: false,
      showEnglish: false,
      blindListen: true,
      showSwc: true,
      playbackRate: 0.75,
      unlockAllVocab: true,
    });
    expect(
      sanitizeSettings({ dailySessionSize: 999, playbackRate: 5 })
        .dailySessionSize,
    ).toBe(25);
  });

  it("encodes and decodes base64url bytes", () => {
    const raw = new Uint8Array([1, 2, 250, 255, 65]);
    const enc = bytesToBase64Url(raw);
    expect(enc).not.toContain("+");
    expect(enc).not.toContain("/");
    expect(base64UrlToBytes(enc)).toEqual(raw);
  });

  it("serializes and deserializes AppState round-trip", async () => {
    const state = createEmptyAppState(123456);
    state.completedStories = ["00001", "00002"];
    state.savedWords = ["買嘢"];
    state.skippedWords = ["好"];
    state.srs["我"] = {
      interval: 8,
      ease: 2.65,
      reps: 3,
      lapses: 1,
      due: 20050,
      lastReviewed: 20042,
    };

    const token = await serializeState(state, 999999);
    const decoded = await deserializeState(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.completedStories).toEqual(["00001", "00002"]);
    expect(decoded?.savedWords).toEqual(["買嘢"]);
    expect(decoded?.skippedWords).toEqual(["好"]);
    expect(decoded?.srs["我"]).toEqual(state.srs["我"]);
    expect(decoded?.updatedAt).toBe(999999);

    // Test default timestamp parameter
    const tokenDefault = await serializeState(state);
    expect(await deserializeState(tokenDefault)).not.toBeNull();
  });

  it("handles uncompressed fallback and malformed inputs cleanly", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    vi.stubGlobal("DecompressionStream", undefined);

    const state = createEmptyAppState(5);
    state.completedStories = ["00001"];
    const rawToken = await serializeState(state, 5);
    const decoded = await deserializeState(rawToken);
    expect(decoded?.completedStories).toEqual(["00001"]);

    // Restore DecompressionStream to verify fallback catch on uncompressed payload
    vi.unstubAllGlobals();
    const decodedViaFallback = await deserializeState(rawToken);
    expect(decodedViaFallback?.completedStories).toEqual(["00001"]);

    expect(await deserializeState("")).toBeNull();
    expect(await deserializeState("   ")).toBeNull();
    expect(await deserializeState("not-valid-json")).toBeNull();

    // Invalid JSON shapes & wrong version
    const encodeJson = (v: unknown) =>
      bytesToBase64Url(new TextEncoder().encode(JSON.stringify(v)));
    expect(await deserializeState(encodeJson([]))).toBeNull();
    expect(await deserializeState(encodeJson({ v: 1 }))).toBeNull();
    expect(
      await deserializeState(encodeJson({ v: 2, sr: null })),
    ).toMatchObject({ srs: {} });
    expect(
      await deserializeState(
        encodeJson({
          v: 2,
          cs: ["00001", 99],
          sr: { a: [0, 0, 0, 0, 0, 0], bad: "nope" },
          sw: "bad",
          sk: ["x"],
          t: "bad",
        }),
      ),
    ).toMatchObject({
      completedStories: ["00001"],
      savedWords: [],
      skippedWords: ["x"],
      updatedAt: 0,
      srs: {
        a: {
          interval: 0,
          ease: 2.5,
          reps: 0,
          lapses: 0,
          due: 0,
          lastReviewed: 0,
        },
      },
    });
  });

  it("merges states keeping newer SRS reviews and computes metrics", () => {
    const local = createEmptyAppState(100);
    local.completedStories = ["00001"];
    local.savedWords = ["買嘢"];
    local.srs["我"] = {
      interval: 3,
      ease: 2.5,
      reps: 2,
      lapses: 0,
      due: 103,
      lastReviewed: 100,
    };
    local.srs["好"] = {
      interval: 3,
      ease: 2.5,
      reps: 2,
      lapses: 0,
      due: 105,
      lastReviewed: 102,
    };
    local.srs["食"] = {
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 101,
      lastReviewed: 100,
    };
    local.srs["去"] = {
      interval: 5,
      ease: 2.5,
      reps: 3,
      lapses: 0,
      due: 105,
      lastReviewed: 100,
    };

    const imported = createEmptyAppState(200);
    imported.completedStories = ["00002"];
    imported.savedWords = ["返工"];
    imported.settings.dailySessionSize = 30;
    imported.srs["我"] = {
      interval: 8,
      ease: 2.5,
      reps: 3,
      lapses: 0,
      due: 109,
      lastReviewed: 101,
    };
    imported.srs["好"] = {
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 101,
      lastReviewed: 100,
    };
    imported.srs["食"] = {
      interval: 3,
      ease: 2.5,
      reps: 2,
      lapses: 0,
      due: 103,
      lastReviewed: 100,
    };
    imported.srs["去"] = {
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 101,
      lastReviewed: 100,
    };
    imported.srs["嚟"] = {
      interval: 1,
      ease: 2.5,
      reps: 1,
      lapses: 0,
      due: 101,
      lastReviewed: 100,
    };

    const merged = mergeStates(local, imported);
    expect(merged.completedStories).toEqual(["00001", "00002"]);
    expect(merged.srs["我"]?.reps).toBe(3);
    expect(merged.srs["好"]?.reps).toBe(2);
    expect(merged.srs["食"]?.reps).toBe(2);
    expect(merged.srs["去"]?.reps).toBe(3);
    expect(merged.srs["嚟"]?.reps).toBe(1);
    expect(merged.settings.dailySessionSize).toBe(30);

    // Local newer keeps local settings
    const mergedLocalWins = mergeStates(imported, local);
    expect(mergedLocalWins.settings.dailySessionSize).toBe(30);

    const metrics = calculateMergeMetrics(local, imported);
    expect(metrics).toEqual({
      stories: { local: 1, merged: 2 },
      srs: { local: 4, merged: 5 },
      savedWords: { local: 1, merged: 2 },
    });
  });

  it("preserves local settings on compact sync and keeps saved/skipped disjoint", async () => {
    const local = createEmptyAppState(500);
    local.settings.dailySessionSize = 50;
    local.settings.blindListen = true;
    local.savedWords = ["開心", "買嘢"];

    // Default-updated remote state (updatedAt=0) does not overwrite local settings
    const remoteDefault = createEmptyAppState(0);
    remoteDefault.skippedWords = ["開心"];
    const tokenDefault = await serializeState(remoteDefault);
    const decodedDefault = await deserializeState(tokenDefault);
    expect(decodedDefault).not.toBeNull();
    const merged = mergeStates(local, decodedDefault!);
    expect(merged.settings.dailySessionSize).toBe(50);
    expect(merged.settings.blindListen).toBe(true);
    expect(merged.skippedWords).toEqual(["開心"]);
    expect(merged.savedWords).toEqual(["買嘢"]);

    // Legacy v2 payload omitting `st` preserves local settings too
    const encodeJson = (v: unknown) =>
      bytesToBase64Url(new TextEncoder().encode(JSON.stringify(v)));
    const decodedNoSettings = await deserializeState(
      encodeJson({ v: 2, cs: ["00001"], t: 999999 }),
    );
    expect(decodedNoSettings?.updatedAt).toBe(0);
    expect(
      mergeStates(local, decodedNoSettings!).settings.dailySessionSize,
    ).toBe(50);
  });

  it("extracts WebRTC token from URL or returns raw string", () => {
    expect(extractRTCToken("https://example.com/?rtc=abc123")).toBe("abc123");
    expect(extractRTCToken("https://example.com/")).toBe(
      "https://example.com/",
    );
    expect(extractRTCToken("raw-token")).toBe("raw-token");
  });
});
