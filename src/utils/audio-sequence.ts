export const ALLOWED_PLAYBACK_RATES = [0.75, 1, 1.25] as const;

export interface AudioSequenceState {
  totalSentences: number;
  currentIndex: number;
  isPlaying: boolean;
  loopSentence: boolean;
  playbackRate: number;
}

export function normalizePlaybackRate(rate: number): number {
  let closest: number = ALLOWED_PLAYBACK_RATES[1];
  let bestDiff = Infinity;
  for (const allowed of ALLOWED_PLAYBACK_RATES) {
    const diff = Math.abs(allowed - rate);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = allowed;
    }
  }
  return closest;
}

export function createAudioSequence(
  totalSentences: number,
  playbackRate: number = 1,
): AudioSequenceState {
  return {
    totalSentences: Math.max(0, totalSentences),
    currentIndex: 0,
    isPlaying: false,
    loopSentence: false,
    playbackRate: normalizePlaybackRate(playbackRate),
  };
}

export function playSentenceAt(
  state: AudioSequenceState,
  index: number,
): AudioSequenceState {
  if (state.totalSentences === 0) {
    return { ...state, isPlaying: false, currentIndex: 0 };
  }
  const clamped = Math.max(0, Math.min(state.totalSentences - 1, index));
  return {
    ...state,
    currentIndex: clamped,
    isPlaying: true,
  };
}

export function togglePlayPause(state: AudioSequenceState): AudioSequenceState {
  if (state.totalSentences === 0) {
    return { ...state, isPlaying: false };
  }
  return {
    ...state,
    isPlaying: !state.isPlaying,
  };
}

export function stepSentence(
  state: AudioSequenceState,
  delta: number,
): AudioSequenceState {
  if (state.totalSentences === 0) {
    return { ...state, currentIndex: 0, isPlaying: false };
  }
  const nextIdx = Math.max(
    0,
    Math.min(state.totalSentences - 1, state.currentIndex + delta),
  );
  return {
    ...state,
    currentIndex: nextIdx,
  };
}

export function onSentenceEnded(state: AudioSequenceState): AudioSequenceState {
  if (!state.isPlaying || state.totalSentences === 0) {
    return { ...state, isPlaying: false };
  }
  if (state.loopSentence) {
    return { ...state, isPlaying: true };
  }
  if (state.currentIndex + 1 < state.totalSentences) {
    return {
      ...state,
      currentIndex: state.currentIndex + 1,
      isPlaying: true,
    };
  }
  return {
    ...state,
    isPlaying: false,
  };
}

export function toggleLoopSentence(
  state: AudioSequenceState,
): AudioSequenceState {
  return {
    ...state,
    loopSentence: !state.loopSentence,
  };
}

export function setSequencePlaybackRate(
  state: AudioSequenceState,
  rate: number,
): AudioSequenceState {
  return {
    ...state,
    playbackRate: normalizePlaybackRate(rate),
  };
}
