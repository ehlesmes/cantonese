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

  it("plays multi-clip sequences in order with lookahead preloading and single onEnded", async () => {
    const main = createFakeAudio(false);
    const pre = createFakeAudio(false);
    let callCount = 0;
    const factory = () =>
      (callCount++ === 0 ? main : pre) as unknown as HTMLAudioElement;

    const onEnded = vi.fn();
    const player = createAudioClipPlayer({ onEnded }, factory);

    expect(await player.playSequence([], 1)).toBe(false);

    // Single-clip sequence
    expect(await player.playSequence(["https://a/hou2.mp3"], 1)).toBe(true);
    expect(main.src).toBe("https://a/hou2.mp3");
    main.trigger("ended");
    expect(onEnded).toHaveBeenCalledTimes(1);

    // Three-clip sequence
    expect(
      await player.playSequence(
        ["https://a/hai6.mp3", "https://a/m4.mp3", "https://a/hai6.mp3"],
        0.75,
      ),
    ).toBe(true);
    expect(main.src).toBe("https://a/hai6.mp3");
    expect(pre.src).toBe("https://a/m4.mp3");

    main.trigger("ended");
    expect(main.src).toBe("https://a/m4.mp3");
    expect(pre.src).toBe("https://a/hai6.mp3");
    expect(onEnded).toHaveBeenCalledTimes(1);

    main.trigger("ended");
    expect(main.src).toBe("https://a/hai6.mp3");
    expect(onEnded).toHaveBeenCalledTimes(1);

    main.trigger("ended");
    expect(onEnded).toHaveBeenCalledTimes(2);

    // Pause cancels active sequence
    expect(
      await player.playSequence(
        ["https://a/gung1.mp3", "https://a/jyun2.mp3"],
        1,
      ),
    ).toBe(true);
    player.pause();
    main.trigger("ended");
    expect(main.src).toBe("https://a/gung1.mp3");
    player.destroy();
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

  it("ignores AbortError and preserves a newer sequence when interrupted", async () => {
    const main = createFakeAudio(false);
    const pre = createFakeAudio(false);
    let callCount = 0;
    let rejectFirst!: (reason?: unknown) => void;
    main.play
      .mockImplementationOnce(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockResolvedValue(undefined);

    const onError = vi.fn();
    const player = createAudioClipPlayer(
      { onError },
      () => (callCount++ === 0 ? main : pre) as unknown as HTMLAudioElement,
    );

    const firstPromise = player.play("https://a/01.mp3", 1);
    const secondPromise = player.playSequence(
      ["https://a/gung1.mp3", "https://a/jyun2.mp3"],
      1,
    );
    const abortErr = new Error("interrupted");
    abortErr.name = "AbortError";
    rejectFirst(abortErr);

    expect(await firstPromise).toBe(false);
    expect(await secondPromise).toBe(true);
    expect(onError).not.toHaveBeenCalled();

    // Second sequence must remain intact after first promise aborted
    main.trigger("ended");
    expect(main.src).toBe("https://a/jyun2.mp3");

    // Stale non-AbortError rejection from an older play() must not call onError
    let rejectStale!: (reason?: unknown) => void;
    main.play
      .mockImplementationOnce(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectStale = reject;
          }),
      )
      .mockResolvedValue(undefined);
    const stalePromise = player.play("https://a/bad.mp3", 1);
    const freshPromise = player.play("https://a/ok.mp3", 1);
    rejectStale(new Error("NotSupportedError"));
    expect(await stalePromise).toBe(false);
    expect(await freshPromise).toBe(true);
    expect(onError).not.toHaveBeenCalled();

    // Active AbortError (same token) still suppresses onError cleanly
    main.play.mockRejectedValueOnce(abortErr);
    expect(await player.play("https://a/aborted.mp3", 1)).toBe(false);
    expect(onError).not.toHaveBeenCalled();

    player.destroy();
  });
});
