export type SpeakWordResult =
  { ok: true } | { ok: false; reason: "unsupported" | "no-cantonese-voice" };

export interface CantoneseSpeechSpeaker {
  speakWord(text: string, rate: number): SpeakWordResult;
  cancel(): void;
}

export interface SpeechCallbacks {
  onError?: () => void;
}

export interface SpeechSynthesisLike {
  getVoices(): SpeechSynthesisVoice[];
  speak(utterance: SpeechSynthesisUtterance): void;
  cancel(): void;
}

export interface SpeechRuntime {
  synth?: SpeechSynthesisLike | undefined;
  Utterance?: (new (text: string) => SpeechSynthesisUtterance) | undefined;
}

function getDefaultSpeechRuntime(): SpeechRuntime {
  if (typeof window === "undefined") return {};
  return {
    synth: window.speechSynthesis,
    Utterance:
      typeof SpeechSynthesisUtterance === "undefined"
        ? undefined
        : SpeechSynthesisUtterance,
  };
}

export function isCantoneseVoiceLang(lang: string): boolean {
  const normalized = lang.toLowerCase().replace(/_/g, "-");
  return (
    normalized === "zh-hk" ||
    normalized.startsWith("zh-hk-") ||
    normalized === "yue" ||
    normalized.startsWith("yue-")
  );
}

export function createCantoneseSpeaker(
  callbacks: SpeechCallbacks = {},
  getRuntime: () => SpeechRuntime = getDefaultSpeechRuntime,
): CantoneseSpeechSpeaker {
  return {
    speakWord(text: string, rate: number): SpeakWordResult {
      const { synth, Utterance } = getRuntime();
      if (!synth || !Utterance) {
        return { ok: false, reason: "unsupported" };
      }

      const voices = synth.getVoices();
      const cantoVoice = voices.find((v) => isCantoneseVoiceLang(v.lang));
      if (voices.length > 0 && !cantoVoice) {
        return { ok: false, reason: "no-cantonese-voice" };
      }

      const utterance = new Utterance(text);
      utterance.lang = cantoVoice ? cantoVoice.lang : "zh-HK";
      if (cantoVoice) {
        utterance.voice = cantoVoice;
      }
      utterance.rate = rate;
      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        if (event.error === "interrupted" || event.error === "canceled") {
          return;
        }
        callbacks.onError?.();
      };

      synth.cancel();
      synth.speak(utterance);
      return { ok: true };
    },
    cancel(): void {
      getRuntime().synth?.cancel();
    },
  };
}
