import type {
  AppState,
  ReviewCardItem,
  SrsRating,
  StoryIndexItem,
  VocabEntry,
} from "../types/index.js";
import { countReviewSummary, getEpochDay, gradeSrsCard } from "../utils/srs.js";
import { getBasePath } from "./data-loader.js";
import { getEl } from "./sys/dom.js";

function formatIntervalDays(days: number): string {
  if (days < 30) return `${days}d`;
  return `${Math.round((days / 30) * 10) / 10}mo`;
}

export function updateSummaryStats(
  vocab: VocabEntry[],
  stories: StoryIndexItem[],
  state: AppState,
) {
  const summary = countReviewSummary(vocab, stories, state, getEpochDay());
  getEl("stat-due").textContent = String(summary.dueCount);
  getEl("stat-waiting").textContent = String(summary.waitingCount);
  getEl("stat-learning").textContent = String(summary.learningCount);
  getEl("stat-mastered").textContent = `${summary.coreMasteredCount} / 1,000`;
  return summary;
}

export function renderIntervalPreviews(wordId: string, state: AppState) {
  const today = getEpochDay();
  const current = state.srs[wordId];
  const ratings: SrsRating[] = ["again", "hard", "good", "easy"];
  for (const rating of ratings) {
    const preview = gradeSrsCard(current, rating, today);
    getEl(`interval-${rating}`).textContent = formatIntervalDays(
      preview.interval,
    );
  }
}

export function renderExampleSection(item: ReviewCardItem) {
  const box = getEl("review-example-box");
  if (!item.example) {
    box.style.display = "none";
    return;
  }
  box.style.display = "block";
  getEl("review-example-c").textContent = item.example.c;
  getEl("review-example-jp").textContent = item.example.jp;
  getEl("review-example-e").textContent = item.example.e;
  const link = getEl("review-example-link") as HTMLAnchorElement;
  link.href = `${getBasePath()}/story/${item.example.storyId}/`;
}
