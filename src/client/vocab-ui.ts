import type {
  AppState,
  ReviewCardItem,
  SrsRating,
  StoryIndexItem,
  VocabEntry,
} from "../types/index.js";
import {
  getStoryAudioUrl,
  pickNextRecommendedStory,
} from "../utils/readiness.js";
import {
  buildDailyReviewQueue,
  countReviewSummary,
  getEpochDay,
  gradeSrsCard,
} from "../utils/srs.js";
import { applySrsReview, toggleSkippedWord } from "../utils/state-modifiers.js";
import {
  getBasePath,
  loadStoriesIndex,
  loadVocabDataset,
} from "./data-loader.js";
import {
  createAudioClipPlayer,
  type AudioClipPlayer,
} from "./sys/audio-player.js";
import { getButtonElement, getEl } from "./sys/dom.js";
import { getAppState, saveAppState } from "./sys/storage.js";
import { initVocabExplorer } from "./vocab-explorer.js";

const EXTRA_ROUND_SIZE = 15;

function formatIntervalDays(days: number): string {
  if (days < 30) return `${days}d`;
  return `${Math.round((days / 30) * 10) / 10}mo`;
}

function updateSummaryStats(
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

function renderIntervalPreviews(wordId: string, state: AppState) {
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

function renderExampleSection(item: ReviewCardItem) {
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

function setupTabSwitching(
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

class ReviewSessionController {
  private reviewStage = getEl("review-stage");
  private reviewEmpty = getEl("review-empty");
  private keepGoingBtn = getButtonElement("review-keep-going-btn");
  private playAudioBtn = getButtonElement("review-play-audio-btn");
  private revealBtn = getButtonElement("review-reveal-btn");
  private skipWordBtn = getButtonElement("review-skip-word-btn");
  private frontActions = getEl("review-front-actions");
  private answerPanel = getEl("review-answer-panel");
  private audioErrorEl = getEl("review-audio-error");

  private queue: ReviewCardItem[] = [];
  private index = 0;
  private isRevealed = false;
  private reviewedThisRound = 0;

  constructor(
    private vocab: VocabEntry[],
    private stories: StoryIndexItem[],
    private player: AudioClipPlayer,
    private getState: () => AppState,
    private setState: (next: AppState) => void,
  ) {}

  public init() {
    this.bindEvents();
    this.startSession();
  }

  public startSession(limitOverride?: number) {
    this.queue = buildDailyReviewQueue(
      this.vocab,
      this.stories,
      this.getState(),
      getEpochDay(),
      limitOverride,
    );
    this.index = 0;
    this.reviewedThisRound = 0;
    this.renderCurrentCard();
  }

  private playCurrentExample() {
    const card = this.queue[this.index];
    if (!card?.example) return;
    this.audioErrorEl.style.display = "none";
    const url = getStoryAudioUrl(card.example.storyId, card.example.sent);
    void this.player.play(url, this.getState().settings.playbackRate);
  }

  private showEmptyOrDoneState() {
    const state = this.getState();
    this.reviewStage.style.display = "none";
    this.reviewEmpty.style.display = "block";
    const summary = updateSummaryStats(this.vocab, this.stories, state);
    const remaining = summary.dueCount + summary.waitingCount;
    const nextStory = pickNextRecommendedStory(this.stories, state);
    const storyCta = getEl("review-story-cta") as HTMLAnchorElement;
    if (nextStory) {
      storyCta.href = `${getBasePath()}/story/${nextStory.id}/`;
      storyCta.textContent = `Read Story #${nextStory.order}: ${nextStory.titleC} →`;
    }
    this.setEmptyCopy(remaining, state.completedStories.length);
    this.keepGoingBtn.style.display = remaining > 0 ? "inline-flex" : "none";
  }

  private setEmptyCopy(remaining: number, completedCount: number) {
    const titleEl = getEl("review-empty-title");
    const descEl = getEl("review-empty-desc");
    if (this.reviewedThisRound > 0) {
      titleEl.textContent = `Nice work! ${this.reviewedThisRound} cards reviewed.`;
      descEl.textContent =
        remaining > 0
          ? `You finished your calm session. ${remaining} more cards are ready if you want to keep going.`
          : "Every unlocked card is up to date. Read another story to unlock new Core Top-1,000 words.";
      return;
    }
    if (completedCount === 0 && remaining === 0) {
      titleEl.textContent = "Read your first story to unlock vocabulary";
      descEl.textContent =
        "Finishing a story unlocks its Core Top-1,000 Cantonese words with native Hong Kong example sentences. You can also unlock all words in Settings.";
      return;
    }
    titleEl.textContent = "You're all caught up!";
    descEl.textContent =
      "No cards are due right now. Read a new story to unlock more vocabulary.";
  }

  private renderCurrentCard() {
    const state = this.getState();
    updateSummaryStats(this.vocab, this.stories, state);
    const item = this.queue[this.index];
    if (!item) {
      this.showEmptyOrDoneState();
      return;
    }

    this.reviewEmpty.style.display = "none";
    this.reviewStage.style.display = "block";
    this.audioErrorEl.style.display = "none";
    this.isRevealed = false;
    this.frontActions.style.display = "block";
    this.answerPanel.style.display = "none";

    getEl("review-progress-label").textContent =
      `Card ${this.index + 1} of ${this.queue.length}`;
    getEl("review-progress-fill").style.width =
      `${Math.round((this.index / this.queue.length) * 100)}%`;

    const kindBadge = getEl("review-card-kind");
    kindBadge.textContent = item.kind === "due" ? "Due Review" : "New Word";
    kindBadge.className =
      item.kind === "due" ? "badge badge-accent" : "badge badge-success";

    getEl("review-rank-badge").textContent = item.word.isCore
      ? `Core Top 1,000 · #${item.word.rank}`
      : `Story Word · #${item.word.rank}`;
    getEl("review-word-zh").textContent = item.word.id;
    this.playAudioBtn.style.display = item.example ? "inline-flex" : "none";

    getEl("review-jp").textContent = item.word.jp;
    getEl("review-gloss").textContent = item.word.gloss;
    getEl("review-alts").textContent =
      item.word.altGlosses.length > 0
        ? `Also: ${item.word.altGlosses.join("; ")}`
        : "";
    renderExampleSection(item);
    renderIntervalPreviews(item.word.id, state);

    const nextCard = this.queue[this.index + 1];
    if (nextCard?.example) {
      this.player.preload(
        getStoryAudioUrl(nextCard.example.storyId, nextCard.example.sent),
      );
    }
  }

  private revealAnswer() {
    if (this.isRevealed || !this.queue[this.index]) return;
    this.isRevealed = true;
    this.frontActions.style.display = "none";
    this.answerPanel.style.display = "block";
  }

  private submitRating(rating: SrsRating) {
    const item = this.queue[this.index];
    if (!item || !this.isRevealed) return;
    const next = applySrsReview(
      this.getState(),
      item.word.id,
      rating,
      getEpochDay(),
    );
    this.setState(next);
    saveAppState(next);
    this.reviewedThisRound++;
    this.index++;
    this.renderCurrentCard();
    if (this.queue[this.index]?.example) this.playCurrentExample();
  }

  private bindEvents() {
    this.playAudioBtn.addEventListener("click", () =>
      this.playCurrentExample(),
    );
    this.revealBtn.addEventListener("click", () => this.revealAnswer());

    this.skipWordBtn.addEventListener("click", () => {
      const item = this.queue[this.index];
      if (!item) return;
      const next = toggleSkippedWord(this.getState(), item.word.id);
      this.setState(next);
      saveAppState(next);
      this.index++;
      this.renderCurrentCard();
    });

    this.answerPanel.addEventListener("click", (event) => {
      const btn = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button[data-rating]",
      );
      if (btn?.dataset.rating) {
        this.submitRating(btn.dataset.rating as SrsRating);
      }
    });

    this.keepGoingBtn.addEventListener("click", () => {
      this.startSession(EXTRA_ROUND_SIZE);
    });

    document.addEventListener("keydown", (e) => this.handleKeydown(e));
  }

  private handleKeydown(event: KeyboardEvent) {
    if (getEl("panel-review").style.display === "none") return;
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    if (event.code === "Space" && !this.isRevealed && this.queue[this.index]) {
      event.preventDefault();
      this.revealAnswer();
      return;
    }
    if (!this.isRevealed) return;
    const keyMap: Record<string, SrsRating> = {
      "1": "again",
      "2": "hard",
      "3": "good",
      "4": "easy",
    };
    const rating = keyMap[event.key];
    if (rating) this.submitRating(rating);
  }
}

async function initVocabPage() {
  let state = getAppState();
  const getState = () => state;
  const setState = (next: AppState) => {
    state = next;
  };

  const audioErrorEl = getEl("review-audio-error");
  const player = createAudioClipPlayer({
    onError: () => {
      audioErrorEl.textContent =
        "Example audio could not be played. Check your connection.";
      audioErrorEl.style.display = "block";
    },
  });
  window.addEventListener("beforeunload", () => player.destroy());

  try {
    const [stories, vocabDataset] = await Promise.all([
      loadStoriesIndex(),
      loadVocabDataset(),
    ]);
    getEl("review-loading").style.display = "none";

    const review = new ReviewSessionController(
      vocabDataset.words,
      stories,
      player,
      getState,
      setState,
    );
    let explorerDirty = false;
    const explorer = initVocabExplorer({
      getState,
      setState,
      vocab: vocabDataset.words,
      stories,
      player,
      onStateMutated: () => {
        explorerDirty = true;
        updateSummaryStats(vocabDataset.words, stories, state);
      },
    });

    setupTabSwitching(
      () => {
        if (explorerDirty) {
          explorerDirty = false;
          review.startSession();
        }
      },
      () => explorer.render(),
    );
    review.init();
  } catch (err) {
    console.error("Failed to load vocab page:", err);
    getEl("review-loading").textContent =
      "Unable to load vocabulary. Please reload the page.";
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void initVocabPage();
  });
} else {
  void initVocabPage();
}
