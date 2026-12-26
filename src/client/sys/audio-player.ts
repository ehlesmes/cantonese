export interface AudioClipPlayer {
  play(url: string, rate: number): Promise<boolean>;
  playSequence(urls: string[], rate: number): Promise<boolean>;
  pause(): void;
  setRate(rate: number): void;
  preload(url: string): void;
  destroy(): void;
}

export interface AudioClipCallbacks {
  onEnded?: () => void;
  onError?: () => void;
}

interface SequenceState {
  urls: string[];
  index: number;
  rate: number;
  token: number;
}

function preloadClip(preloadAudio: HTMLAudioElement, url: string): void {
  if (preloadAudio.src !== url) {
    preloadAudio.src = url;
    preloadAudio.load();
  }
}

async function startClip(
  audio: HTMLAudioElement,
  url: string,
  rate: number,
  state: SequenceState,
  callbacks: AudioClipCallbacks,
): Promise<boolean> {
  const token = ++state.token;
  try {
    if (audio.src !== url) {
      audio.src = url;
    }
    audio.currentTime = 0;
    audio.playbackRate = rate;
    await audio.play();
    return token === state.token;
  } catch (err: unknown) {
    if (token !== state.token) {
      return false;
    }
    state.urls = [];
    state.index = 0;
    if (err instanceof Error && err.name === "AbortError") {
      return false;
    }
    callbacks.onError?.();
    return false;
  }
}

export function createAudioClipPlayer(
  callbacks: AudioClipCallbacks = {},
  audioFactory: () => HTMLAudioElement = () => new Audio(),
): AudioClipPlayer {
  const audio = audioFactory();
  const preloadAudio = audioFactory();
  preloadAudio.preload = "auto";
  const state: SequenceState = { urls: [], index: 0, rate: 1, token: 0 };

  const clearSequence = () => {
    state.urls = [];
    state.index = 0;
  };

  const handleEnded = () => {
    if (state.index + 1 < state.urls.length) {
      state.index += 1;
      const nextUrl = state.urls[state.index]!;
      const lookahead = state.urls[state.index + 1];
      if (lookahead) preloadClip(preloadAudio, lookahead);
      void startClip(audio, nextUrl, state.rate, state, callbacks);
      return;
    }
    clearSequence();
    callbacks.onEnded?.();
  };

  const handleError = () => {
    clearSequence();
    callbacks.onError?.();
  };

  audio.addEventListener("ended", handleEnded);
  audio.addEventListener("error", handleError);

  return {
    play: (url, rate) => {
      clearSequence();
      return startClip(audio, url, rate, state, callbacks);
    },
    playSequence: (urls, rate) => {
      if (urls.length === 0) return Promise.resolve(false);
      state.urls = [...urls];
      state.index = 0;
      state.rate = rate;
      if (state.urls[1]) preloadClip(preloadAudio, state.urls[1]);
      return startClip(audio, state.urls[0]!, rate, state, callbacks);
    },
    pause: () => {
      state.token += 1;
      clearSequence();
      audio.pause();
    },
    setRate: (rate) => {
      state.rate = rate;
      audio.playbackRate = rate;
    },
    preload: (url) => preloadClip(preloadAudio, url),
    destroy: () => {
      state.token += 1;
      clearSequence();
      audio.pause();
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    },
  };
}
