import {
  AUDIO_BASE_URL,
  type AppState,
  type StoryIndexItem,
  type StoryReadiness,
} from "../types/index.js";

export function isWordKnownForReadiness(
  wordId: string,
  state: AppState,
  skippedSet?: Set<string>,
): boolean {
  const isSkipped = skippedSet
    ? skippedSet.has(wordId)
    : state.skippedWords.includes(wordId);
  if (isSkipped) return true;
  const card = state.srs[wordId];
  return card !== undefined && card.reps >= 1;
}

export function calculateStoryReadiness(
  story: StoryIndexItem,
  state: AppState,
  unlockedSet?: Set<string>,
): StoryReadiness {
  const skippedSet = new Set(state.skippedWords);
  const savedSet = new Set(state.savedWords);
  const totalWords = story.wordIds.length;
  let knownWords = 0;
  for (const w of story.wordIds) {
    if (isWordKnownForReadiness(w, state, skippedSet)) {
      knownWords++;
    }
  }

  let unseenCoreCount = 0;
  for (const w of story.top1000Ids) {
    if (
      !state.srs[w] &&
      !skippedSet.has(w) &&
      !savedSet.has(w) &&
      !unlockedSet?.has(w)
    ) {
      unseenCoreCount++;
    }
  }

  const readinessPct =
    totalWords === 0 ? 100 : Math.round((knownWords / totalWords) * 100);

  return {
    storyId: story.id,
    totalWords,
    knownWords,
    unseenCoreCount,
    readinessPct,
  };
}

export function pickNextRecommendedStory(
  storiesIndex: StoryIndexItem[],
  state: AppState,
): StoryIndexItem | null {
  const completed = new Set(state.completedStories);
  for (const story of storiesIndex) {
    if (!completed.has(story.id)) {
      return story;
    }
  }
  return null;
}

export function getStoryAudioUrl(
  storyId: string,
  sent: number,
  baseUrl: string = AUDIO_BASE_URL,
): string {
  const padded = String(sent).padStart(2, "0");
  return `${baseUrl}/${storyId}/${padded}.mp3`;
}

export function getNewCoreWordsForStory(
  story: StoryIndexItem,
  state: AppState,
  unlockedSet?: Set<string>,
): string[] {
  const skipped = new Set(state.skippedWords);
  const saved = new Set(state.savedWords);
  return story.top1000Ids.filter(
    (w) =>
      !state.srs[w] && !skipped.has(w) && !saved.has(w) && !unlockedSet?.has(w),
  );
}
