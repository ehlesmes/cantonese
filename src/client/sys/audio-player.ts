export interface AudioClipPlayer {
  play(url: string, rate: number): Promise<boolean>;
  pause(): void;
  setRate(rate: number): void;
  preload(url: string): void;
  destroy(): void;
}

export interface AudioClipCallbacks {
  onEnded?: () => void;
  onError?: () => void;
}

export function createAudioClipPlayer(
  callbacks: AudioClipCallbacks = {},
  audioFactory: () => HTMLAudioElement = () => new Audio(),
): AudioClipPlayer {
  const audio = audioFactory();
  const preloadAudio = audioFactory();
  preloadAudio.preload = "auto";

  const handleEnded = () => {
    callbacks.onEnded?.();
  };
  const handleError = () => {
    callbacks.onError?.();
  };

  audio.addEventListener("ended", handleEnded);
  audio.addEventListener("error", handleError);

  return {
    async play(url: string, rate: number): Promise<boolean> {
      try {
        if (audio.src !== url) {
          audio.src = url;
        }
        audio.currentTime = 0;
        audio.playbackRate = rate;
        await audio.play();
        return true;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return false;
        }
        callbacks.onError?.();
        return false;
      }
    },
    pause(): void {
      audio.pause();
    },
    setRate(rate: number): void {
      audio.playbackRate = rate;
    },
    preload(url: string): void {
      if (preloadAudio.src !== url) {
        preloadAudio.src = url;
        preloadAudio.load();
      }
    },
    destroy(): void {
      audio.pause();
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    },
  };
}
