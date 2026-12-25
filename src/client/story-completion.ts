import type { StoryIndexItem, VocabMetaEntry } from "../types/index.js";
import { getNewCoreWordsForStory } from "../utils/readiness.js";
import { getUnlockedWordIds } from "../utils/srs.js";
import {
  markStoryCompleted,
  unmarkStoryCompleted,
} from "../utils/state-modifiers.js";
import {
  highlightSavedTokens,
  type PopoverContext,
  type StoryClientMeta,
} from "./story-popover.js";
import { el, getButtonElement, getEl } from "./sys/dom.js";
import { saveAppState } from "./sys/storage.js";

function buildStubIndexItem(meta: StoryClientMeta): StoryIndexItem {
  return {
    id: meta.id,
    order: meta.order,
    level: meta.level,
    titleC: "",
    titleE: "",
    adult: false,
    verifTransl: true,
    hasSwc: meta.hasSwc,
    sentenceCount: meta.sentenceNums.length,
    wordIds: [],
    top1000Ids: meta.top1000Ids,
    hblUrl: "",
    attribs: "",
  };
}

function renderUnlockCheckboxes(
  container: HTMLElement,
  wordIds: string[],
  vocabMap: Map<string, VocabMetaEntry>,
  uncheckedWords: Set<string>,
) {
  for (const wordId of wordIds) {
    const entry = vocabMap.get(wordId);
    const input = el("input", {
      type: "checkbox",
      dataset: { unlockWord: wordId },
    }) as HTMLInputElement;
    input.checked = !uncheckedWords.has(wordId);
    input.addEventListener("change", () => {
      if (input.checked) uncheckedWords.delete(wordId);
      else uncheckedWords.add(wordId);
    });
    const label = el("label", { className: "unlock-item" }, [
      input,
      el("span", {}, [
        el("strong", { textContent: wordId }),
        entry ? ` (${entry.jp}) — ${entry.gloss}` : "",
      ]),
    ]);
    container.appendChild(label);
  }
}

class CompletionDrawerController {
  private doneBadge = getEl("story-done-badge");
  private summaryEl = getEl("completion-summary");
  private unlockControls = getEl("unlock-list-controls");
  private unlockMeta = getEl("unlock-list-meta");
  private unlockExpandBtn = getButtonElement("unlock-expand-btn");
  private unlockWrap = getEl("unlock-list-wrap");
  private container = getEl("unlock-words-container");
  private completeBtn = getButtonElement("complete-story-btn");
  private vocabLink = getEl("post-complete-vocab-link");
  private uncheckedWords = new Set<string>();
  private expanded = false;
  private lastWordCount = 0;

  constructor(private ctx: PopoverContext) {
    this.completeBtn.addEventListener("click", () =>
      this.handleToggleComplete(),
    );
    this.unlockExpandBtn.addEventListener("click", () => {
      this.expanded = !this.expanded;
      this.syncUnlockListLayout();
    });
    this.container.addEventListener("scroll", () => this.updateOverflowFade());
    window.addEventListener("resize", () => this.syncUnlockListLayout());
    this.refresh();
  }

  private updateOverflowFade() {
    if (this.expanded || this.lastWordCount === 0) {
      this.unlockWrap.classList.remove("has-overflow");
      return;
    }
    const overflows =
      this.container.scrollHeight > this.container.clientHeight + 2;
    const atBottom =
      this.container.scrollTop + this.container.clientHeight >=
      this.container.scrollHeight - 4;
    this.unlockWrap.classList.toggle("has-overflow", overflows && !atBottom);
  }

  private syncUnlockListLayout() {
    const hasWords = this.lastWordCount > 0;
    this.unlockControls.style.display = hasWords ? "flex" : "none";
    this.unlockWrap.style.display = hasWords ? "block" : "none";
    if (!hasWords) {
      this.unlockWrap.classList.remove("has-overflow", "expanded");
      return;
    }

    this.container.classList.toggle("expanded", this.expanded);
    this.unlockWrap.classList.toggle("expanded", this.expanded);

    const overflows =
      !this.expanded &&
      this.container.scrollHeight > this.container.clientHeight + 2;
    const showExpandControl = this.expanded || overflows;
    const unit = this.lastWordCount === 1 ? "word" : "words";
    this.unlockMeta.textContent = showExpandControl
      ? `${this.lastWordCount} unseen Core Top-1,000 ${unit} (story order) — scroll or expand to see all`
      : `${this.lastWordCount} unseen Core Top-1,000 ${unit} (story order)`;
    this.unlockExpandBtn.style.display = showExpandControl
      ? "inline-flex"
      : "none";
    this.unlockExpandBtn.textContent = this.expanded
      ? "Collapse list"
      : `Expand all (${this.lastWordCount})`;
    this.updateOverflowFade();
  }

  public refresh() {
    const state = this.ctx.getState();
    const isCompleted = state.completedStories.includes(this.ctx.meta.id);
    this.doneBadge.style.display = isCompleted ? "inline-flex" : "none";
    this.vocabLink.style.display = isCompleted ? "inline-flex" : "none";
    this.container.replaceChildren();
    this.lastWordCount = 0;

    if (isCompleted) {
      this.completeBtn.textContent = "Unmark Completed";
      this.completeBtn.className = "btn btn-sm";
      this.summaryEl.textContent =
        "Story completed! Its Core Top-1,000 words are unlocked in your daily vocabulary queue.";
      this.syncUnlockListLayout();
      return;
    }

    const vocabMap = this.ctx.getVocabMap();
    const unlocked = getUnlockedWordIds(this.ctx.getStoriesIndex(), state, [
      ...vocabMap.values(),
    ]);
    const newCore = getNewCoreWordsForStory(
      buildStubIndexItem(this.ctx.meta),
      state,
      unlocked,
    );
    this.lastWordCount = newCore.length;
    this.completeBtn.textContent =
      newCore.length > 0
        ? `✓ Complete Story & Unlock ${newCore.length} Core Words`
        : "✓ Mark Story Complete";
    this.completeBtn.className = "btn btn-secondary";

    if (newCore.length === 0) {
      this.summaryEl.textContent =
        "All Core Top-1,000 words from this story are already in your vocabulary queue.";
      this.syncUnlockListLayout();
      return;
    }
    this.summaryEl.textContent =
      "Check the Core Top-1,000 words you want to practice (uncheck words you already know):";
    renderUnlockCheckboxes(
      this.container,
      newCore,
      vocabMap,
      this.uncheckedWords,
    );
    this.syncUnlockListLayout();
  }

  private handleToggleComplete() {
    const state = this.ctx.getState();
    if (state.completedStories.includes(this.ctx.meta.id)) {
      const next = unmarkStoryCompleted(state, this.ctx.meta.id);
      this.ctx.setState(next);
      saveAppState(next);
      this.refresh();
      return;
    }

    const skipped: string[] = [];
    this.container
      .querySelectorAll<HTMLInputElement>("input[data-unlock-word]")
      .forEach((input) => {
        if (!input.checked && input.dataset.unlockWord) {
          skipped.push(input.dataset.unlockWord);
        }
      });

    const next = markStoryCompleted(state, this.ctx.meta.id, skipped);
    this.ctx.setState(next);
    saveAppState(next);
    highlightSavedTokens(next);
    this.refresh();
  }
}

export function initCompletionDrawer(ctx: PopoverContext) {
  return new CompletionDrawerController(ctx);
}
