import type {
  AppState,
  StoryIndexItem,
  VocabMetaEntry,
} from "../types/index.js";
import { getUnlockedWordIds, getWordStatus } from "../utils/srs.js";
import {
  toggleSavedWord,
  toggleSkippedWord,
} from "../utils/state-modifiers.js";
import { getBasePath } from "./data-loader.js";
import { getButtonElement, getEl } from "./sys/dom.js";
import { saveAppState } from "./sys/storage.js";

export interface StoryClientMeta {
  id: string;
  order: number;
  level: number;
  hasSwc: boolean;
  top1000Ids: string[];
  sentenceNums: number[];
  nextStoryId: string | null;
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
  private activeGrammarSlug: string | null = null;
  private activeGrammarTitle = "";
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
    this.activeGrammarSlug = btn.dataset.grammarSlug ?? null;
    this.activeGrammarTitle = btn.dataset.grammarTitle ?? "";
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
    this.activeGrammarSlug = null;
    this.activeGrammarTitle = "";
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
    this.updateGrammarLink();
  }

  private updateGrammarLink() {
    if (this.activeGrammarSlug) {
      this.grammarLink.href = `${getBasePath()}/grammar/${this.activeGrammarSlug}/`;
      this.grammarLink.title = this.activeGrammarTitle;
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

  private flashCopyLabel(label: string) {
    this.resetCopyLabel();
    this.copyBtn.textContent = label;
    this.copyResetTimer = setTimeout(() => {
      this.copyBtn.textContent = "Copy";
      this.copyResetTimer = null;
    }, 1500);
  }

  private copyWord() {
    if (!this.activeWordId) return;
    const text = this.activeWordId;
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      this.flashCopyLabel("Copy unavailable");
      return;
    }
    clipboard
      .writeText(text)
      .then(() => {
        if (this.activeWordId !== text) return;
        this.flashCopyLabel("✓ Copied");
      })
      .catch((err: unknown) => {
        console.error("Failed to copy word:", err);
        if (this.activeWordId !== text) return;
        this.flashCopyLabel("Copy failed");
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
