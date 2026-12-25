import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createCantoneseSpeaker,
  isCantoneseVoiceLang,
  type SpeechSynthesisLike,
} from "./speech.js";

function createFakeVoice(lang: string): SpeechSynthesisVoice {
  return {
    default: false,
    lang,
    localService: true,
    name: `Voice (${lang})`,
    voiceURI: `uri:${lang}`,
  };
}

class FakeUtterance {
  public lang = "";
  public rate = 1;
  public voice: SpeechSynthesisVoice | null = null;
  public onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
  public constructor(public text: string) {}
}

function createFakeSynth(voices: SpeechSynthesisVoice[]): {
  synth: SpeechSynthesisLike;
  spoken: FakeUtterance[];
  cancelSpy: ReturnType<typeof vi.fn>;
} {
  const spoken: FakeUtterance[] = [];
  const cancelSpy = vi.fn();
  const synth: SpeechSynthesisLike = {
    getVoices: () => voices,
    speak: (u) => {
      spoken.push(u as unknown as FakeUtterance);
    },
    cancel: cancelSpy,
  };
  return { synth, spoken, cancelSpy };
}

describe("sys/speech", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("matches Hong Kong Cantonese and Yue voice tags only", () => {
    expect(isCantoneseVoiceLang("zh-HK")).toBe(true);
    expect(isCantoneseVoiceLang("zh_HK_x_default")).toBe(true);
    expect(isCantoneseVoiceLang("yue")).toBe(true);
    expect(isCantoneseVoiceLang("yue-Hant-HK")).toBe(true);
    expect(isCantoneseVoiceLang("zh-CN")).toBe(false);
    expect(isCantoneseVoiceLang("en-US")).toBe(false);
  });

  it("speaks a word using an available Cantonese voice and handles error events", () => {
    const canto = createFakeVoice("zh-HK");
    const mandarin = createFakeVoice("zh-CN");
    const { synth, spoken, cancelSpy } = createFakeSynth([mandarin, canto]);
    const onError = vi.fn();
    const speaker = createCantoneseSpeaker({ onError }, () => ({
      synth,
      Utterance: FakeUtterance as unknown as new (
        text: string,
      ) => SpeechSynthesisUtterance,
    }));

    expect(speaker.speakWord("公園", 0.75)).toEqual({ ok: true });
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.text).toBe("公園");
    expect(spoken[0]?.voice).toBe(canto);
    expect(spoken[0]?.lang).toBe("zh-HK");
    expect(spoken[0]?.rate).toBe(0.75);

    // Interrupted/canceled events are ignored; real errors trigger onError
    spoken[0]?.onerror?.({
      error: "interrupted",
    } as SpeechSynthesisErrorEvent);
    spoken[0]?.onerror?.({
      error: "canceled",
    } as SpeechSynthesisErrorEvent);
    expect(onError).not.toHaveBeenCalled();

    spoken[0]?.onerror?.({
      error: "synthesis-failed",
    } as SpeechSynthesisErrorEvent);
    expect(onError).toHaveBeenCalledTimes(1);

    speaker.cancel();
    expect(cancelSpy).toHaveBeenCalledTimes(2);
  });

  it("refuses to fall back to Mandarin when voices are loaded without Cantonese", () => {
    const { synth, spoken } = createFakeSynth([
      createFakeVoice("en-US"),
      createFakeVoice("zh-CN"),
    ]);
    const speaker = createCantoneseSpeaker({}, () => ({
      synth,
      Utterance: FakeUtterance as unknown as new (
        text: string,
      ) => SpeechSynthesisUtterance,
    }));

    expect(speaker.speakWord("你好", 1)).toEqual({
      ok: false,
      reason: "no-cantonese-voice",
    });
    expect(spoken).toHaveLength(0);
  });

  it("falls back to lang zh-HK when voice list is empty (still loading)", () => {
    const { synth, spoken } = createFakeSynth([]);
    const speaker = createCantoneseSpeaker({}, () => ({
      synth,
      Utterance: FakeUtterance as unknown as new (
        text: string,
      ) => SpeechSynthesisUtterance,
    }));

    expect(speaker.speakWord("喺", 1)).toEqual({ ok: true });
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.voice).toBeNull();
    expect(spoken[0]?.lang).toBe("zh-HK");
    // Exercise optional onError callback when unset
    spoken[0]?.onerror?.({
      error: "audio-busy",
    } as SpeechSynthesisErrorEvent);
  });

  it("returns unsupported when runtime lacks speechSynthesis or Utterance", () => {
    // Default runtime in Node (no window)
    const defaultSpeaker = createCantoneseSpeaker();
    expect(defaultSpeaker.speakWord("食", 1)).toEqual({
      ok: false,
      reason: "unsupported",
    });
    defaultSpeaker.cancel();

    // Window present without SpeechSynthesisUtterance
    const { synth } = createFakeSynth([]);
    vi.stubGlobal("window", { speechSynthesis: synth });
    expect(defaultSpeaker.speakWord("食", 1)).toEqual({
      ok: false,
      reason: "unsupported",
    });

    // Window present with both speechSynthesis and SpeechSynthesisUtterance
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
    );
    expect(defaultSpeaker.speakWord("食", 1)).toEqual({ ok: true });
  });
});
