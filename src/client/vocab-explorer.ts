import type {
  AppState,
  StoryIndexItem,
  VocabEntry,
  WordMasteryStatus,
} from "../types/index.js";
import { getStoryAudioUrl } from "../utils/readiness.js";
import {
  toggleSavedWord,
  toggleSkippedWord,
} from "../utils/state-modifiers.js";
import {
  filterVocabEntries,
  type VocabExplorerRow,
  type VocabFilterOptions,
} from "../utils/vocab-filter.js";
import type { AudioClipPlayer } from "./sys/audio-player.js";
import { el, getButtonElement, getEl, getInputElement } from "./sys/dom.js";
import { saveAppState } from "./sys/storage.js";

const PAGE_SIZE = 50;

export interface ExplorerContext {
  getState: () => AppState;
  setState: (next: AppState) => void;
  vocab: VocabEntry[];
  stories: StoryIndexItem[];
  player: AudioClipPlayer;
  onStateMutated: () => void;
}

function statusBadgeClass(status: WordMasteryStatus): string {
  if (status === "mastered") return "badge badge-success";
  if (status === "learning") return "badge badge-accent";
  if (status === "waiting") return "badge badge-warning";
  return "badge";
}

function createVocabRowElement(
  row: VocabExplorerRow,
  state: AppState,
  ctx: ExplorerContext,
  rerender: () => void,
): HTMLElement {
  const { entry, status } = row;
  const isSaved = state.savedWords.includes(entry.id);
  const isSkipped = state.skippedWords.includes(entry.id);
  const example = entry.examples[0] ?? null;

  const audioBtn = example
    ? el("button", {
        type: "button",
        className: "btn btn-sm",
        textContent: "🔊",
        title: `Play example: ${example.c}`,
        "aria-label": `Play example sentence for ${entry.id}`,
        onClick: () => {
          const url = getStoryAudioUrl(example.storyId, example.sent);
          void ctx.player.play(url, ctx.getState().settings.playbackRate);
        },
      })
    : null;

  const saveBtn = el("button", {
    type: "button",
    className: isSaved ? "btn btn-sm btn-primary" : "btn btn-sm",
    textContent: isSaved ? "✓ Saved" : "+ Save",
    onClick: () => {
      const next = toggleSavedWord(ctx.getState(), entry.id);
      ctx.setState(next);
      saveAppState(next);
      ctx.onStateMutated();
      rerender();
    },
  });

  const skipBtn = el("button", {
    type: "button",
    className: "btn btn-sm",
    textContent: isSkipped ? "Unskip" : "Skip",
    onClick: () => {
      const next = toggleSkippedWord(ctx.getState(), entry.id);
      ctx.setState(next);
      saveAppState(next);
      ctx.onStateMutated();
      rerender();
    },
  });

  return el("div", { className: "vocab-row", dataset: { wordId: entry.id } }, [
    el("div", { className: "vocab-row-main" }, [
      el("div", { className: "vocab-row-head" }, [
        el("span", { className: "badge", textContent: `#${entry.rank}` }),
        el("span", { className: "vocab-row-zh", textContent: entry.id }),
        el("span", { className: "vocab-row-jp", textContent: entry.jp }),
        el("span", {
          className: statusBadgeClass(status),
          textContent: status,
        }),
      ]),
      el("div", {
        className: "vocab-row-gloss",
        textContent:
          entry.altGlosses.length > 0
            ? `${entry.gloss} · ${entry.altGlosses.join("; ")}`
            : entry.gloss,
      }),
    ]),
    el("div", { className: "vocab-row-actions" }, [audioBtn, saveBtn, skipBtn]),
  ]) as HTMLElement;
}

export function initVocabExplorer(ctx: ExplorerContext) {
  const scopeRow = getEl("explorer-scope-row");
  const searchInput = getInputElement("explorer-search-input");
  const statusSelect = getEl("explorer-status-select") as HTMLSelectElement;
  const countEl = getEl("explorer-count");
  const listEl = getEl("explorer-list");
  const moreBtn = getButtonElement("explorer-more-btn");

  const options: VocabFilterOptions = {
    scope: "core",
    status: "all",
    query: "",
  };
  let visibleLimit = PAGE_SIZE;

  function render() {
    const state = ctx.getState();
    const rows = filterVocabEntries(ctx.vocab, ctx.stories, state, options);
    const slice = rows.slice(0, visibleLimit);
    countEl.textContent = `Showing ${slice.length} of ${rows.length} words`;

    listEl.replaceChildren();
    if (slice.length === 0) {
      listEl.appendChild(
        el("p", {
          className: "muted",
          textContent: "No words match your filters.",
        }),
      );
      moreBtn.style.display = "none";
      return;
    }

    const frag = document.createDocumentFragment();
    for (const row of slice) {
      frag.appendChild(createVocabRowElement(row, state, ctx, render));
    }
    listEl.appendChild(frag);
    moreBtn.style.display = rows.length > visibleLimit ? "inline-flex" : "none";
  }

  scopeRow.addEventListener("click", (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-scope]",
    );
    if (!btn) return;
    const scope = btn.dataset.scope as VocabFilterOptions["scope"];
    options.scope = scope;
    visibleLimit = PAGE_SIZE;
    scopeRow.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", c === btn);
    });
    render();
  });

  searchInput.addEventListener("input", () => {
    options.query = searchInput.value;
    visibleLimit = PAGE_SIZE;
    render();
  });

  statusSelect.addEventListener("change", () => {
    options.status = statusSelect.value as VocabFilterOptions["status"];
    visibleLimit = PAGE_SIZE;
    render();
  });

  moreBtn.addEventListener("click", () => {
    visibleLimit += PAGE_SIZE;
    render();
  });

  return { render };
}
