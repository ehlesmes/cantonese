import { describe, it, expect, vi, afterEach } from "vitest";
import { createAudioClipPlayer } from "./audio-player.js";

function createFakeAudio(shouldFailPlay: boolean = false) {
  const listeners = new Map<string, () => void>();
  const fake = {
    src: "",
    preload: "",
    currentTime: 0,
    playbackRate: 1,
    play: vi.fn(async () => {
      if (shouldFailPlay) throw new Error("blocked");
    }),
    pause: vi.fn(),
    load: vi.fn(),
    addEventListener: vi.fn((ev: string, fn: () => void) => {
      listeners.set(ev, fn);
    }),
    removeEventListener: vi.fn((ev: string) => {
      listeners.delete(ev);
    }),
    trigger(ev: string) {
      listeners.get(ev)?.();
    },
  };
  return fake;
}

describe("sys/audio-player", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("plays, pauses, adjusts rate, preloads, and cleans up listeners", async () => {
    const main = createFakeAudio(false);
    const pre = createFakeAudio(false);
    let callCount = 0;
    const factory = () =>
      (callCount++ === 0 ? main : pre) as unknown as HTMLAudioElement;

    const onEnded = vi.fn();
    const onError = vi.fn();
    const player = createAudioClipPlayer({ onEnded, onError }, factory);

    expect(await player.play("https://a/01.mp3", 0.75)).toBe(true);
    expect(main.src).toBe("https://a/01.mp3");
    expect(main.playbackRate).toBe(0.75);

    // Playing same URL reuses src without resetting it unnecessarily
    expect(await player.play("https://a/01.mp3", 1)).toBe(true);
    expect(main.playbackRate).toBe(1);

    player.setRate(1.25);
    expect(main.playbackRate).toBe(1.25);

    player.preload("https://a/02.mp3");
    player.preload("https://a/02.mp3");
    expect(pre.load).toHaveBeenCalledTimes(1);

    main.trigger("ended");
    expect(onEnded).toHaveBeenCalledTimes(1);

    main.trigger("error");
    expect(onError).toHaveBeenCalledTimes(1);

    player.pause();
    expect(main.pause).toHaveBeenCalledTimes(1);

    player.destroy();
    expect(main.removeEventListener).toHaveBeenCalledTimes(2);
  });

  it("handles play rejection and default Audio constructor cleanly", async () => {
    const failing = createFakeAudio(true);
    vi.stubGlobal(
      "Audio",
      vi.fn(function () {
        return failing;
      }),
    );

    const player = createAudioClipPlayer();
    expect(await player.play("https://a/bad.mp3", 1)).toBe(false);
    failing.trigger("ended");
    failing.trigger("error");
    player.destroy();
  });

  it("ignores AbortError when switching audio clips rapidly", async () => {
    const aborting = createFakeAudio(false);
    const abortErr = new Error("interrupted");
    abortErr.name = "AbortError";
    aborting.play.mockRejectedValueOnce(abortErr);

    const onError = vi.fn();
    const player = createAudioClipPlayer(
      { onError },
      () => aborting as unknown as HTMLAudioElement,
    );
    expect(await player.play("https://a/01.mp3", 1)).toBe(false);
    expect(onError).not.toHaveBeenCalled();
    player.destroy();
  });
});
