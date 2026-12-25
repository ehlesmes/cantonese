import type {
  AppState,
  StoryIndexItem,
  VocabMetaEntry,
} from "../types/index.js";
import {
  ALLOWED_PLAYBACK_RATES,
  createAudioSequence,
  onSentenceEnded,
  playSentenceAt,
  setSequencePlaybackRate,
  stepSentence,
  toggleLoopSentence,
  togglePlayPause,
  type AudioSequenceState,
} from "../utils/audio-sequence.js";
import { getStoryAudioUrl } from "../utils/readiness.js";
import { updateUserSettings } from "../utils/state-modifiers.js";
import { loadStoriesIndex, loadVocabMeta } from "./data-loader.js";
import { initCompletionDrawer } from "./story-completion.js";
import {
  createWordPopoverController,
  highlightSavedTokens,
  type StoryClientMeta,
} from "./story-popover.js";
import { createAudioClipPlayer } from "./sys/audio-player.js";
import { getButtonElement, getEl } from "./sys/dom.js";
import { getAppState, saveAppState } from "./sys/storage.js";

function parseStoryMeta(): StoryClientMeta {
  const raw = getEl("story-meta").textContent ?? "{}";
  return JSON.parse(raw) as StoryClientMeta;
}

function nextPlaybackRate(current: number): number {
  const idx = ALLOWED_PLAYBACK_RATES.indexOf(
    current as (typeof ALLOWED_PLAYBACK_RATES)[number],
  );
  return ALLOWED_PLAYBACK_RATES[(idx + 1) % ALLOWED_PLAYBACK_RATES.length]!;
}

function applyScaffoldingClasses(reader: HTMLElement, state: AppState) {
  reader.classList.toggle("blind-listen", state.settings.blindListen);
  reader.classList.toggle("hide-jyutping", !state.settings.showJyutping);
  reader.classList.toggle("hide-english", !state.settings.showEnglish);
  reader.classList.toggle("show-swc", state.settings.showSwc);

  const pairs: Array<[string, boolean]> = [
    ["toggle-blind-btn", state.settings.blindListen],
    ["toggle-jyutping-btn", state.settings.showJyutping],
    ["toggle-english-btn", state.settings.showEnglish],
    ["toggle-swc-btn", state.settings.showSwc],
  ];
  for (const [id, active] of pairs) {
    const btn = document.getElementById(id);
    if (btn) {
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  }
}

function initScaffoldingControls(
  reader: HTMLElement,
  getState: () => AppState,
  setState: (next: AppState) => void,
) {
  const update = (patch: Partial<AppState["settings"]>) => {
    const next = updateUserSettings(getState(), patch);
    setState(next);
    saveAppState(next);
    applyScaffoldingClasses(reader, next);
  };

  getButtonElement("toggle-blind-btn").addEventListener("click", () => {
    update({ blindListen: !getState().settings.blindListen });
  });
  getButtonElement("toggle-jyutping-btn").addEventListener("click", () => {
    update({ showJyutping: !getState().settings.showJyutping });
  });
  getButtonElement("toggle-english-btn").addEventListener("click", () => {
    update({ showEnglish: !getState().settings.showEnglish });
  });

  const swcBtn = document.getElementById("toggle-swc-btn");
  if (swcBtn) {
    swcBtn.addEventListener("click", () => {
      update({ showSwc: !getState().settings.showSwc });
    });
  }

  applyScaffoldingClasses(reader, getState());
}

class StoryAudioController {
  private playBtn = getButtonElement("audio-play-btn");
  private prevBtn = getButtonElement("audio-prev-btn");
  private nextBtn = getButtonElement("audio-next-btn");
  private loopBtn = getButtonElement("audio-loop-btn");
  private speedBtn = getButtonElement("audio-speed-btn");
  private counterEl = getEl("audio-counter");
  private errorBanner = getEl("audio-error-banner");
  private cards = Array.from(
    document.querySelectorAll<HTMLElement>(".sentence-card"),
  );
  private seq: AudioSequenceState;
  private player;

  constructor(
    private meta: StoryClientMeta,
    private getState: () => AppState,
    private setState: (next: AppState) => void,
  ) {
    this.seq = createAudioSequence(
      meta.sentenceNums.length,
      getState().settings.playbackRate,
    );
    this.player = createAudioClipPlayer({
      onEnded: () => this.handleEnded(),
      onError: () => this.handleError(),
    });
  }

  public init() {
    this.bindEvents();
    this.render(false);
    window.addEventListener("beforeunload", () => this.player.destroy());
  }

  private handleEnded() {
    this.seq = onSentenceEnded(this.seq);
    this.render(true);
    if (this.seq.isPlaying) void this.playCurrent();
  }

  private handleError() {
    this.errorBanner.textContent =
      "Audio clip could not be played. Check your connection or try the next line.";
    this.errorBanner.style.display = "block";
    this.seq = { ...this.seq, isPlaying: false };
    this.render(false);
  }

  private async playCurrent() {
    this.errorBanner.style.display = "none";
    const sentNum = this.meta.sentenceNums[this.seq.currentIndex];
    if (sentNum === undefined) return;
    const url = getStoryAudioUrl(this.meta.id, sentNum);
    const nextSent = this.meta.sentenceNums[this.seq.currentIndex + 1];
    if (nextSent !== undefined) {
      this.player.preload(getStoryAudioUrl(this.meta.id, nextSent));
    }
    await this.player.play(url, this.seq.playbackRate);
  }

  private render(scrollIntoView: boolean) {
    this.playBtn.textContent = this.seq.isPlaying ? "⏸ Pause" : "▶ Play";
    this.counterEl.textContent = `${this.seq.currentIndex + 1} / ${this.seq.totalSentences}`;
    this.loopBtn.classList.toggle("active", this.seq.loopSentence);
    this.loopBtn.setAttribute("aria-pressed", String(this.seq.loopSentence));
    this.speedBtn.textContent = `${this.seq.playbackRate}×`;

    this.cards.forEach((card, idx) => {
      const isActive = idx === this.seq.currentIndex;
      card.classList.toggle("active", isActive);
      if (isActive && scrollIntoView) {
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }

  private bindEvents() {
    this.playBtn.addEventListener("click", () => {
      this.seq = togglePlayPause(this.seq);
      this.render(this.seq.isPlaying);
      if (this.seq.isPlaying) void this.playCurrent();
      else this.player.pause();
    });

    this.prevBtn.addEventListener("click", () => {
      this.seq = stepSentence(this.seq, -1);
      this.render(true);
      if (this.seq.isPlaying) void this.playCurrent();
    });

    this.nextBtn.addEventListener("click", () => {
      this.seq = stepSentence(this.seq, 1);
      this.render(true);
      if (this.seq.isPlaying) void this.playCurrent();
    });

    this.loopBtn.addEventListener("click", () => {
      this.seq = toggleLoopSentence(this.seq);
      this.render(false);
    });

    this.speedBtn.addEventListener("click", () => {
      const rate = nextPlaybackRate(this.seq.playbackRate);
      this.seq = setSequencePlaybackRate(this.seq, rate);
      this.player.setRate(rate);
      const next = updateUserSettings(this.getState(), { playbackRate: rate });
      this.setState(next);
      saveAppState(next);
      this.render(false);
    });

    document.addEventListener("click", (event) => {
      const btn = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "[data-play-index]",
      );
      if (!btn) return;
      const idx = Number(btn.dataset.playIndex);
      if (!Number.isInteger(idx)) return;
      this.seq = playSentenceAt(this.seq, idx);
      this.render(false);
      void this.playCurrent();
    });
  }
}

async function initStoryPage() {
  const meta = parseStoryMeta();
  const reader = getEl("story-reader");
  let state = getAppState();
  let vocabMap = new Map<string, VocabMetaEntry>();
  let storiesIndex: StoryIndexItem[] = [];

  const getState = () => state;
  const setState = (next: AppState) => {
    state = next;
  };

  initScaffoldingControls(reader, getState, setState);
  new StoryAudioController(meta, getState, setState).init();
  highlightSavedTokens(state);

  let completion: { refresh: () => void } | null = null;
  const ctx = {
    meta,
    getState,
    setState,
    getVocabMap: () => vocabMap,
    getStoriesIndex: () => storiesIndex,
    onMutated: () => completion?.refresh(),
  };

  const popover = createWordPopoverController(ctx);
  completion = initCompletionDrawer(ctx);

  reader.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    if (reader.classList.contains("blind-listen")) {
      const body = target.closest<HTMLElement>(".sentence-body");
      const card = body?.closest<HTMLElement>(".sentence-card");
      if (card && !card.classList.contains("peeked")) {
        card.classList.add("peeked");
        return;
      }
    }
    const tokenBtn = target.closest<HTMLButtonElement>(".word-token");
    if (tokenBtn) popover.open(tokenBtn);
  });

  reader.dataset.ready = "true";

  try {
    const [stories, vocabMeta] = await Promise.all([
      loadStoriesIndex(),
      loadVocabMeta(),
    ]);
    storiesIndex = stories;
    vocabMap = new Map(vocabMeta.words.map((w) => [w.id, w]));
    popover.refresh();
    completion.refresh();
  } catch (err) {
    console.warn("Could not enrich story with vocab metadata:", err);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void initStoryPage();
  });
} else {
  void initStoryPage();
}
