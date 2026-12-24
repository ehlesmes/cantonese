import type { AppState, SrsRating, UserSettings } from "../types/index.js";
import { gradeSrsCard } from "./srs.js";

export function markStoryCompleted(
  state: AppState,
  storyId: string,
  skippedCoreWords: string[] = [],
  nowMs: number = Date.now(),
): AppState {
  const completedStories = state.completedStories.includes(storyId)
    ? state.completedStories
    : [...state.completedStories, storyId].sort();

  const skippedWords = [
    ...new Set([...state.skippedWords, ...skippedCoreWords]),
  ].sort();

  const savedWords = state.savedWords.filter(
    (w) => !skippedCoreWords.includes(w),
  );

  return {
    ...state,
    completedStories,
    skippedWords,
    savedWords,
    updatedAt: nowMs,
  };
}

export function unmarkStoryCompleted(
  state: AppState,
  storyId: string,
  nowMs: number = Date.now(),
): AppState {
  return {
    ...state,
    completedStories: state.completedStories.filter((id) => id !== storyId),
    updatedAt: nowMs,
  };
}

export function toggleSavedWord(
  state: AppState,
  wordId: string,
  nowMs: number = Date.now(),
): AppState {
  const isSaved = state.savedWords.includes(wordId);
  if (isSaved) {
    return {
      ...state,
      savedWords: state.savedWords.filter((w) => w !== wordId),
      updatedAt: nowMs,
    };
  }
  return {
    ...state,
    savedWords: [...state.savedWords, wordId].sort(),
    skippedWords: state.skippedWords.filter((w) => w !== wordId),
    updatedAt: nowMs,
  };
}

export function toggleSkippedWord(
  state: AppState,
  wordId: string,
  nowMs: number = Date.now(),
): AppState {
  const isSkipped = state.skippedWords.includes(wordId);
  if (isSkipped) {
    return {
      ...state,
      skippedWords: state.skippedWords.filter((w) => w !== wordId),
      updatedAt: nowMs,
    };
  }
  return {
    ...state,
    skippedWords: [...state.skippedWords, wordId].sort(),
    savedWords: state.savedWords.filter((w) => w !== wordId),
    updatedAt: nowMs,
  };
}

export function applySrsReview(
  state: AppState,
  wordId: string,
  rating: SrsRating,
  todayDay: number,
  nowMs: number = Date.now(),
): AppState {
  const nextCard = gradeSrsCard(state.srs[wordId], rating, todayDay);
  return {
    ...state,
    srs: {
      ...state.srs,
      [wordId]: nextCard,
    },
    skippedWords: state.skippedWords.filter((w) => w !== wordId),
    updatedAt: nowMs,
  };
}

export function updateUserSettings(
  state: AppState,
  patch: Partial<UserSettings>,
  nowMs: number = Date.now(),
): AppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      ...patch,
    },
    updatedAt: nowMs,
  };
}
