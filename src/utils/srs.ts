import type {
  AppState,
  ReviewCardItem,
  SrsCard,
  SrsRating,
  StoryIndexItem,
  VocabEntry,
  VocabExample,
  WordMasteryStatus,
} from "../types/index.js";

export const MS_PER_DAY = 86_400_000;
export const DEFAULT_EASE = 2.5;
export const MIN_EASE = 1.3;
export const MAX_EASE = 3.0;
export const MASTERED_INTERVAL_DAYS = 14;

export function getEpochDay(ms: number = Date.now()): number {
  return Math.floor(ms / MS_PER_DAY);
}

function roundEase(ease: number): number {
  const clamped = Math.max(MIN_EASE, Math.min(MAX_EASE, ease));
  return Math.round(clamped * 100) / 100;
}

export function gradeSrsCard(
  current: SrsCard | undefined,
  rating: SrsRating,
  todayDay: number,
): SrsCard {
  const prev: SrsCard = current ?? {
    interval: 0,
    ease: DEFAULT_EASE,
    reps: 0,
    lapses: 0,
    due: todayDay,
    lastReviewed: 0,
  };

  if (rating === "again") {
    return {
      interval: 1,
      ease: roundEase(prev.ease - 0.2),
      reps: 0,
      lapses: prev.lapses + 1,
      due: todayDay + 1,
      lastReviewed: todayDay,
    };
  }

  if (rating === "hard") {
    const interval =
      prev.reps === 0 ? 1 : Math.max(1, Math.round(prev.interval * 1.2));
    return {
      interval,
      ease: roundEase(prev.ease - 0.15),
      reps: prev.reps + 1,
      lapses: prev.lapses,
      due: todayDay + interval,
      lastReviewed: todayDay,
    };
  }

  if (rating === "easy") {
    const interval =
      prev.reps === 0
        ? 4
        : Math.max(4, Math.round(prev.interval * prev.ease * 1.3));
    return {
      interval,
      ease: roundEase(prev.ease + 0.15),
      reps: prev.reps + 1,
      lapses: prev.lapses,
      due: todayDay + interval,
      lastReviewed: todayDay,
    };
  }

  // "good"
  let interval: number;
  if (prev.reps === 0) {
    interval = 1;
  } else if (prev.reps === 1) {
    interval = 3;
  } else {
    interval = Math.max(1, Math.round(prev.interval * prev.ease));
  }

  return {
    interval,
    ease: roundEase(prev.ease),
    reps: prev.reps + 1,
    lapses: prev.lapses,
    due: todayDay + interval,
    lastReviewed: todayDay,
  };
}

export function isCardMastered(card: SrsCard | undefined): boolean {
  return (
    card !== undefined &&
    card.interval >= MASTERED_INTERVAL_DAYS &&
    card.reps >= 2
  );
}

function addNonSkippedWords(
  target: Set<string>,
  words: Iterable<string>,
  skipped: Set<string>,
): void {
  for (const w of words) {
    if (!skipped.has(w)) target.add(w);
  }
}

export function getUnlockedWordIds(
  storiesIndex: StoryIndexItem[],
  state: AppState,
  vocab: Array<Pick<VocabEntry, "id">>,
): Set<string> {
  const skipped = new Set(state.skippedWords);
  const completed = new Set(state.completedStories);
  const unlocked = new Set<string>();

  const allStoriesDone =
    storiesIndex.length > 0 && completed.size >= storiesIndex.length;

  if (state.settings.unlockAllVocab || allStoriesDone) {
    addNonSkippedWords(
      unlocked,
      vocab.map((entry) => entry.id),
      skipped,
    );
    return unlocked;
  }

  for (const story of storiesIndex) {
    if (completed.has(story.id)) {
      addNonSkippedWords(unlocked, story.top1000Ids, skipped);
    }
  }
  addNonSkippedWords(unlocked, state.savedWords, skipped);
  addNonSkippedWords(unlocked, Object.keys(state.srs), skipped);

  return unlocked;
}

export function getWordStatus(
  wordId: string,
  state: AppState,
  unlockedSet: Set<string>,
  skippedSet?: Set<string>,
): WordMasteryStatus {
  const isSkipped = skippedSet
    ? skippedSet.has(wordId)
    : state.skippedWords.includes(wordId);
  if (isSkipped) return "skipped";
  const card = state.srs[wordId];
  if (card) {
    return isCardMastered(card) ? "mastered" : "learning";
  }
  if (unlockedSet.has(wordId)) return "waiting";
  return "unseen";
}

export function pickBestExampleForUser(
  entry: VocabEntry,
  completedStories: Set<string>,
): VocabExample | null {
  if (entry.examples.length === 0) return null;
  for (const ex of entry.examples) {
    if (completedStories.has(ex.storyId)) return ex;
  }
  return entry.examples[0]!;
}

export function buildDailyReviewQueue(
  vocab: VocabEntry[],
  storiesIndex: StoryIndexItem[],
  state: AppState,
  todayDay: number,
  limitOverride?: number,
): ReviewCardItem[] {
  const limit = Math.max(1, limitOverride ?? state.settings.dailySessionSize);
  const unlocked = getUnlockedWordIds(storiesIndex, state, vocab);
  const completed = new Set(state.completedStories);
  const skipped = new Set(state.skippedWords);

  const dueItems: Array<{
    entry: VocabEntry;
    overdue: number;
    interval: number;
  }> = [];
  const waitingItems: VocabEntry[] = [];

  for (const entry of vocab) {
    if (skipped.has(entry.id)) continue;
    const card = state.srs[entry.id];
    if (card) {
      if (card.due <= todayDay) {
        dueItems.push({
          entry,
          overdue: todayDay - card.due,
          interval: card.interval,
        });
      }
    } else if (unlocked.has(entry.id)) {
      waitingItems.push(entry);
    }
  }

  dueItems.sort(
    (a, b) =>
      b.overdue - a.overdue ||
      a.interval - b.interval ||
      a.entry.rank - b.entry.rank,
  );
  waitingItems.sort((a, b) => a.rank - b.rank);

  const result: ReviewCardItem[] = [];
  for (const item of dueItems) {
    if (result.length >= limit) break;
    result.push({
      word: item.entry,
      kind: "due",
      example: pickBestExampleForUser(item.entry, completed),
    });
  }
  for (const entry of waitingItems) {
    if (result.length >= limit) break;
    result.push({
      word: entry,
      kind: "new",
      example: pickBestExampleForUser(entry, completed),
    });
  }
  return result;
}

export interface ReviewSummary {
  dueCount: number;
  waitingCount: number;
  learningCount: number;
  masteredCount: number;
  coreMasteredCount: number;
  coreUnlockedCount: number;
}

export function countReviewSummary(
  vocab: Array<Pick<VocabEntry, "id" | "isCore">>,
  storiesIndex: StoryIndexItem[],
  state: AppState,
  todayDay: number,
): ReviewSummary {
  const unlocked = getUnlockedWordIds(storiesIndex, state, vocab);
  const skipped = new Set(state.skippedWords);

  let dueCount = 0;
  let waitingCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  let coreMasteredCount = 0;
  let coreUnlockedCount = 0;

  for (const entry of vocab) {
    if (skipped.has(entry.id)) continue;
    const isUnlocked = unlocked.has(entry.id);
    if (entry.isCore && isUnlocked) coreUnlockedCount++;

    const card = state.srs[entry.id];
    if (card) {
      if (card.due <= todayDay) dueCount++;
      if (isCardMastered(card)) {
        masteredCount++;
        if (entry.isCore) coreMasteredCount++;
      } else {
        learningCount++;
      }
    } else if (isUnlocked) {
      waitingCount++;
    }
  }

  return {
    dueCount,
    waitingCount,
    learningCount,
    masteredCount,
    coreMasteredCount,
    coreUnlockedCount,
  };
}
