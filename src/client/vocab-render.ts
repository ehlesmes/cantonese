import type {
  AppState,
  ReviewCardItem,
  SrsRating,
  StoryIndexItem,
  VocabEntry,
} from "../types/index.js";
import { countReviewSummary, getEpochDay, gradeSrsCard } from "../utils/srs.js";
import { getBasePath } from "./data-loader.js";
import {
  createAudioClipPlayer,
  type AudioClipPlayer,
} from "./sys/audio-player.js";
import { getButtonElement, getEl } from "./sys/dom.js";
import {
  createCantoneseSpeaker,
  type CantoneseSpeechSpeaker,
} from "./sys/speech.js";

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

export function formatSpeechUnavailableMessage(
  reason: "unsupported" | "no-cantonese-voice",
  includeSentenceHint: boolean,
): string {
  const hint = includeSentenceHint
    ? " You can still reveal the answer to play the native example sentence."
    : "";
  if (reason === "no-cantonese-voice") {
    return `No Hong Kong Cantonese (zh-HK) voice is installed on this browser.${hint}`;
  }
  return `Single-word speech is not supported in this browser.${hint}`;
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

export function setupTabSwitching(
  onReviewOpen: () => void,
  onExplorerOpen: () => void,
) {
  const tabReviewBtn = getButtonElement("tab-review-btn");
  const tabExplorerBtn = getButtonElement("tab-explorer-btn");
  const reviewPanel = getEl("panel-review");
  const explorerPanel = getEl("panel-explorer");

  const setTab = (tab: "review" | "explorer") => {
    const isReview = tab === "review";
    tabReviewBtn.classList.toggle("active", isReview);
    tabReviewBtn.setAttribute("aria-selected", String(isReview));
    tabExplorerBtn.classList.toggle("active", !isReview);
    tabExplorerBtn.setAttribute("aria-selected", String(!isReview));
    reviewPanel.style.display = isReview ? "block" : "none";
    explorerPanel.style.display = isReview ? "none" : "block";
    if (isReview) onReviewOpen();
    else onExplorerOpen();
  };

  tabReviewBtn.addEventListener("click", () => setTab("review"));
  tabExplorerBtn.addEventListener("click", () => setTab("explorer"));
}

export interface VocabAudioServices {
  player: AudioClipPlayer;
  reviewSpeaker: CantoneseSpeechSpeaker;
  explorerSpeaker: CantoneseSpeechSpeaker;
}

export function createVocabAudioServices(): VocabAudioServices {
  const audioErrorEl = getEl("review-audio-error");
  const explorerAudioErrorEl = getEl("explorer-audio-error");
  const showError = (el: HTMLElement, message: string) => {
    el.textContent = message;
    el.style.display = "block";
  };
  const player = createAudioClipPlayer({
    onError: () =>
      showError(
        audioErrorEl,
        "Example audio could not be played. Check your connection.",
      ),
  });
  const reviewSpeaker = createCantoneseSpeaker({
    onError: () =>
      showError(
        audioErrorEl,
        "Word pronunciation failed in this browser. Try again or play the example sentence after revealing.",
      ),
  });
  const explorerSpeaker = createCantoneseSpeaker({
    onError: () =>
      showError(
        explorerAudioErrorEl,
        "Word pronunciation failed in this browser.",
      ),
  });
  window.addEventListener("beforeunload", () => {
    player.destroy();
    reviewSpeaker.cancel();
  });
  return { player, reviewSpeaker, explorerSpeaker };
}
