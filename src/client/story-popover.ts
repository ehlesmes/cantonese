import type {
  AppState,
  StoryIndexItem,
  VocabMetaEntry,
} from "../types/index.js";
import { getNewCoreWordsForStory } from "../utils/readiness.js";
import { getUnlockedWordIds, getWordStatus } from "../utils/srs.js";
import {
  markStoryCompleted,
  toggleSavedWord,
  toggleSkippedWord,
  unmarkStoryCompleted,
} from "../utils/state-modifiers.js";
import { getBasePath } from "./data-loader.js";
import { el, getButtonElement, getEl } from "./sys/dom.js";
import { saveAppState } from "./sys/storage.js";

export interface StoryClientMeta {
  id: string;
  order: number;
  level: number;
  hasSwc: boolean;
  top1000Ids: string[];
  sentenceNums: number[];
  nextStoryId: string | null;
  tokenGrammar?: Record<string, { slug: string; title: string }>;
}

export interface PopoverContext {
  meta: StoryClientMeta;
  getState: () => AppState;
  setState: (next: AppState) => void;
  getVocabMap: () => Map<string, VocabMetaEntry>;
  getStoriesIndex: () => StoryIndexItem[];
  onMutated?: () => void;
}

export function highlightSavedTokens(state: AppState) {
  const savedSet = new Set([...state.savedWords, ...Object.keys(state.srs)]);
  document.querySelectorAll<HTMLButtonElement>(".word-token").forEach((btn) => {
    const id = btn.dataset.wordId;
    btn.classList.toggle("saved-word", id !== undefined && savedSet.has(id));
  });
}

function formatStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    mastered: "Mastered",
    learning: "In SRS",
    waiting: "Unlocked",
    skipped: "Skipped",
  };
  return labels[status] ?? "New";
}

function formatRankBadge(
  entry: VocabMetaEntry | undefined,
  status: string,
): string {
  const statusText = formatStatusLabel(status);
  return entry?.isCore ? `Core #${entry.rank} · ${statusText}` : statusText;
}

class WordPopoverController {
  private popover = getEl("word-popover");
  private zhEl = getEl("popover-word-zh");
  private jpEl = getEl("popover-word-jp");
  private badgeEl = getEl("popover-word-badge");
  private glossEl = getEl("popover-word-gloss");
  private altsEl = getEl("popover-word-alts");
  private saveBtn = getButtonElement("popover-save-btn");
  private copyBtn = getButtonElement("popover-copy-btn");
  private skipBtn = getButtonElement("popover-skip-btn");
  private grammarLink = getEl("popover-grammar-link") as HTMLAnchorElement;
  private closeBtn = getButtonElement("popover-close-btn");

  private activeWordId: string | null = null;
  private activeFallbackJp = "";
  private activeFallbackGloss = "";
  private selectedBtn: HTMLButtonElement | null = null;
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private ctx: PopoverContext) {
    this.saveBtn.addEventListener("click", () => this.toggleSave());
    this.copyBtn.addEventListener("click", () => this.copyWord());
    this.skipBtn.addEventListener("click", () => this.toggleSkip());
    this.closeBtn.addEventListener("click", () => this.close());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.activeWordId) this.close();
    });
  }

  public open(btn: HTMLButtonElement) {
    const wordId = btn.dataset.wordId;
    if (!wordId) return;
    this.selectedBtn?.classList.remove("selected");
    this.selectedBtn = btn;
    this.selectedBtn.classList.add("selected");

    this.activeWordId = wordId;
    this.activeFallbackJp = btn.dataset.wordJp ?? "";
    this.activeFallbackGloss = btn.dataset.wordGloss ?? "";
    this.resetCopyLabel();
    this.refresh();
    this.popover.classList.add("open");
    this.popover.setAttribute("aria-hidden", "false");
  }

  public close() {
    this.popover.classList.remove("open");
    this.popover.setAttribute("aria-hidden", "true");
    this.selectedBtn?.classList.remove("selected");
    this.selectedBtn = null;
    this.activeWordId = null;
    this.resetCopyLabel();
  }

  public refresh() {
    if (!this.activeWordId) return;
    const state = this.ctx.getState();
    const vocabMap = this.ctx.getVocabMap();
    const entry = vocabMap.get(this.activeWordId);
    const unlocked = getUnlockedWordIds(this.ctx.getStoriesIndex(), state, [
      ...vocabMap.values(),
    ]);
    const status = getWordStatus(this.activeWordId, state, unlocked);

    this.zhEl.textContent = this.activeWordId;
    this.jpEl.textContent = entry?.jp || this.activeFallbackJp;
    this.glossEl.textContent =
      entry?.gloss || this.activeFallbackGloss || "(no gloss)";
    this.altsEl.textContent =
      entry && entry.altGlosses.length > 0
        ? `Also: ${entry.altGlosses.join("; ")}`
        : "";
    this.badgeEl.textContent = formatRankBadge(entry, status);

    this.saveBtn.textContent = state.savedWords.includes(this.activeWordId)
      ? "✓ Saved to SRS"
      : "+ Save to SRS";
    this.skipBtn.textContent = state.skippedWords.includes(this.activeWordId)
      ? "Undo Skip"
      : "Mark Known (Skip)";
    this.updateGrammarLink(this.activeWordId);
  }

  private updateGrammarLink(wordId: string) {
    const grammarHit = this.ctx.meta.tokenGrammar?.[wordId];
    if (grammarHit) {
      this.grammarLink.href = `${getBasePath()}/grammar/${grammarHit.slug}/`;
      this.grammarLink.title = grammarHit.title;
      this.grammarLink.style.display = "inline-flex";
    } else {
      this.grammarLink.style.display = "none";
    }
  }

  private resetCopyLabel() {
    if (this.copyResetTimer !== null) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
    this.copyBtn.textContent = "Copy";
  }

  private copyWord() {
    if (!this.activeWordId) return;
    const text = this.activeWordId;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        this.resetCopyLabel();
        this.copyBtn.textContent = "✓ Copied";
        this.copyResetTimer = setTimeout(() => {
          this.copyBtn.textContent = "Copy";
          this.copyResetTimer = null;
        }, 1500);
      })
      .catch((err: unknown) => {
        console.error("Failed to copy word:", err);
      });
  }

  private toggleSave() {
    if (!this.activeWordId) return;
    const next = toggleSavedWord(this.ctx.getState(), this.activeWordId);
    this.ctx.setState(next);
    saveAppState(next);
    highlightSavedTokens(next);
    this.refresh();
    this.ctx.onMutated?.();
  }

  private toggleSkip() {
    if (!this.activeWordId) return;
    const next = toggleSkippedWord(this.ctx.getState(), this.activeWordId);
    this.ctx.setState(next);
    saveAppState(next);
    highlightSavedTokens(next);
    this.refresh();
    this.ctx.onMutated?.();
  }
}

export function createWordPopoverController(ctx: PopoverContext) {
  return new WordPopoverController(ctx);
}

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
    this.refresh();
  }

  private syncUnlockListLayout() {
    const hasWords = this.lastWordCount > 0;
    const isLong = this.lastWordCount > 6;
    this.unlockControls.style.display = hasWords ? "flex" : "none";
    this.unlockWrap.style.display = hasWords ? "block" : "none";
    if (!hasWords) return;

    const unit = this.lastWordCount === 1 ? "word" : "words";
    this.unlockMeta.textContent = isLong
      ? `${this.lastWordCount} unseen Core Top-1,000 ${unit} (story order) — scroll or expand to see all`
      : `${this.lastWordCount} unseen Core Top-1,000 ${unit} (story order)`;
    this.unlockExpandBtn.style.display = isLong ? "inline-flex" : "none";
    this.unlockExpandBtn.textContent = this.expanded
      ? "Collapse list"
      : `Expand all (${this.lastWordCount})`;
    this.container.classList.toggle("expanded", this.expanded);
    this.unlockWrap.classList.toggle("expanded", this.expanded);
    this.unlockWrap.classList.toggle("has-overflow", isLong && !this.expanded);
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
