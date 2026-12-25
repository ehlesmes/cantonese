import type {
  AppState,
  StoryIndexItem,
  StorySource,
  VocabMetaEntry,
} from "../types/index.js";
import {
  calculateStoryReadiness,
  pickNextRecommendedStory,
} from "../utils/readiness.js";
import {
  countReviewSummary,
  getEpochDay,
  getUnlockedWordIds,
} from "../utils/srs.js";
import {
  filterStories,
  type StoryFilterOptions,
} from "../utils/vocab-filter.js";
import { getBasePath, loadStoriesIndex, loadVocabMeta } from "./data-loader.js";
import { el, getEl, getInputElement } from "./sys/dom.js";
import { getAppState } from "./sys/storage.js";

function badge(text: string, variant = ""): HTMLElement {
  return el("span", {
    className: variant ? `badge ${variant}` : "badge",
    textContent: text,
  }) as HTMLElement;
}

function statCell(value: string, label: string): HTMLElement {
  return el("div", { className: "daily-stat" }, [
    el("span", { className: "daily-stat-value", textContent: value }),
    el("span", { className: "daily-stat-label", textContent: label }),
  ]) as HTMLElement;
}

function renderTodayStory(
  stories: StoryIndexItem[],
  state: AppState,
  unlockedSet: Set<string>,
) {
  const body = getEl("today-story-body");
  const actions = getEl("today-story-actions");
  body.replaceChildren();
  actions.replaceChildren();

  const nextStory = pickNextRecommendedStory(stories, state);
  const base = getBasePath();

  if (!nextStory) {
    body.append(
      el("div", {
        className: "daily-story-title-c",
        textContent: `All ${stories.length} stories completed!`,
      }),
      el("p", {
        className: "daily-story-title-e",
        textContent: "Re-listen to any story below or continue daily reviews.",
      }),
    );
    actions.appendChild(
      el("a", {
        className: "btn btn-secondary",
        href: `${base}/vocab/`,
        textContent: "Open Vocabulary Review",
      }),
    );
    return;
  }

  const readiness = calculateStoryReadiness(nextStory, state, unlockedSet);
  const meta = el(
    "div",
    { className: "daily-meta-row", style: "margin-top: 0.55rem;" },
    [
      badge(`Level ${nextStory.level}`, "badge-accent"),
      badge(`#${nextStory.order} of ${stories.length}`),
      badge(`${readiness.readinessPct}% ready`, "badge-success"),
      badge(`${nextStory.sentenceCount} sentences`),
    ],
  );

  body.append(
    el("div", {
      className: "daily-story-title-c",
      textContent: nextStory.titleC,
    }),
    el("div", {
      className: "daily-story-title-e",
      textContent: nextStory.titleE,
    }),
    meta,
    el("p", {
      className: "muted",
      style: "font-size: 0.84rem; margin-top: 0.5rem;",
      textContent: `${state.completedStories.length} / ${stories.length} stories done · ${readiness.unseenCoreCount} new Core words in this story`,
    }),
  );

  actions.appendChild(
    el("a", {
      className: "btn btn-primary",
      href: `${base}/story/${nextStory.id}/`,
      textContent: "Listen & Read Today's Story →",
    }),
  );
}

function renderTodayVocab(
  stories: StoryIndexItem[],
  vocab: VocabMetaEntry[],
  state: AppState,
) {
  const body = getEl("today-vocab-body");
  const actions = getEl("today-vocab-actions");
  body.replaceChildren();
  actions.replaceChildren();

  const summary = countReviewSummary(vocab, stories, state, getEpochDay());
  const sessionCap = state.settings.dailySessionSize;
  const totalAvailable = summary.dueCount + summary.waitingCount;
  const sessionCount = Math.min(sessionCap, totalAvailable);
  const corePct = Math.min(
    100,
    Math.round((summary.coreMasteredCount / 1000) * 100),
  );

  const statsRow = el(
    "div",
    { className: "daily-stats-row", style: "margin-top: 0.45rem;" },
    [
      statCell(String(summary.dueCount), "Due today"),
      statCell(String(summary.waitingCount), "Unlocked waiting"),
      statCell(`${summary.coreMasteredCount}/1000`, "Core mastered"),
    ],
  );

  const track = el(
    "div",
    { className: "progress-track", style: "margin-top: 0.65rem;" },
    [el("div", { className: "progress-fill", style: `width: ${corePct}%;` })],
  );

  body.append(
    statsRow,
    track,
    el("p", {
      className: "muted",
      style: "font-size: 0.84rem; margin-top: 0.45rem;",
      textContent:
        totalAvailable > 0
          ? `Calm session cap: up to ${sessionCap} cards (${sessionCount} ready now)`
          : "Complete a story to unlock its high-frequency Cantonese words.",
    }),
  );

  actions.appendChild(
    el("a", {
      className: totalAvailable > 0 ? "btn btn-secondary" : "btn",
      href: `${getBasePath()}/vocab/`,
      textContent:
        totalAvailable > 0
          ? `Start Daily Review (${sessionCount}) →`
          : "Explore Core 1,000 Vocabulary →",
    }),
  );
}

function buildStoryCard(
  story: StoryIndexItem,
  state: AppState,
  completedSet: Set<string>,
  unlockedSet: Set<string>,
  base: string,
): HTMLElement {
  const isDone = completedSet.has(story.id);
  const readiness = calculateStoryReadiness(story, state, unlockedSet);

  const topBadges = el("div", { className: "daily-meta-row" }, [
    badge(`Lv ${story.level}`, "badge-accent"),
    badge(`#${story.order}`),
    story.source === "sbc" ? badge("Storybooks Canada") : null,
    story.adult ? badge("Teen/Adult") : null,
  ]);

  const statusBadge = isDone
    ? badge("✓ Done", "badge-success")
    : badge(`${readiness.readinessPct}% ready`);

  const footerRight = story.verifTransl
    ? el("span", { textContent: `${readiness.unseenCoreCount} new core` })
    : badge("Auto-translated", "badge-warning");

  return el(
    "a",
    {
      className: isDone ? "story-card completed" : "story-card",
      href: `${base}/story/${story.id}/`,
      dataset: { storyId: story.id },
    },
    [
      el("div", { className: "story-card-top" }, [topBadges, statusBadge]),
      el("div", {}, [
        el("div", {
          className: "story-card-title-c",
          textContent: story.titleC,
        }),
        el("div", {
          className: "story-card-title-e",
          textContent: story.titleE,
        }),
      ]),
      el("div", { className: "story-card-footer" }, [
        el("span", { textContent: `${story.sentenceCount} sentences` }),
        footerRight,
      ]),
    ],
  ) as HTMLElement;
}

function renderStoryGrid(
  stories: StoryIndexItem[],
  state: AppState,
  unlockedSet: Set<string>,
  options: StoryFilterOptions,
) {
  const grid = getEl("story-library-grid");
  const countEl = getEl("library-count");
  const filtered = filterStories(stories, state.completedStories, options);
  countEl.textContent = `Showing ${filtered.length} of ${stories.length} stories`;

  grid.replaceChildren();
  if (filtered.length === 0) {
    grid.appendChild(
      el("p", {
        className: "muted",
        textContent: "No stories match your current filters.",
      }),
    );
    return;
  }

  const completedSet = new Set(state.completedStories);
  const base = getBasePath();
  const frag = document.createDocumentFragment();
  for (const story of filtered) {
    frag.appendChild(
      buildStoryCard(story, state, completedSet, unlockedSet, base),
    );
  }
  grid.appendChild(frag);
}

async function initHomePage() {
  const state = getAppState();
  const filters: StoryFilterOptions = {
    level: "all",
    source: "all",
    adultOnly: false,
    verifiedOnly: false,
    hideCompleted: false,
    query: "",
  };

  try {
    const [stories, vocabMeta] = await Promise.all([
      loadStoriesIndex(),
      loadVocabMeta(),
    ]);
    const unlockedSet = getUnlockedWordIds(stories, state, vocabMeta.words);

    renderTodayStory(stories, state, unlockedSet);
    renderTodayVocab(stories, vocabMeta.words, state);
    renderStoryGrid(stories, state, unlockedSet, filters);

    const levelRow = getEl("level-filter-row");
    levelRow.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      const btn = target.closest<HTMLButtonElement>("button[data-level]");
      if (!btn) return;
      const raw = btn.dataset.level;
      filters.level = raw === "all" ? "all" : Number(raw);
      levelRow.querySelectorAll(".chip").forEach((chip) => {
        chip.classList.toggle("active", chip === btn);
      });
      renderStoryGrid(stories, state, unlockedSet, filters);
    });

    const searchInput = getInputElement("story-search-input");
    const sourceSelect = getEl("filter-source-select") as HTMLSelectElement;
    const adultCheck = getInputElement("filter-adult-only");
    const verifiedCheck = getInputElement("filter-verified-only");
    const hideCompletedCheck = getInputElement("filter-hide-completed");

    const onFilterChange = () => {
      filters.query = searchInput.value;
      filters.source = sourceSelect.value as StorySource | "all";
      filters.adultOnly = adultCheck.checked;
      filters.verifiedOnly = verifiedCheck.checked;
      filters.hideCompleted = hideCompletedCheck.checked;
      renderStoryGrid(stories, state, unlockedSet, filters);
    };

    searchInput.addEventListener("input", onFilterChange);
    sourceSelect.addEventListener("change", onFilterChange);
    adultCheck.addEventListener("change", onFilterChange);
    verifiedCheck.addEventListener("change", onFilterChange);
    hideCompletedCheck.addEventListener("change", onFilterChange);
  } catch (err) {
    console.error("Failed to initialize home page:", err);
    getEl("story-library-grid").textContent =
      "Unable to load stories. Please reload the page.";
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void initHomePage();
  });
} else {
  void initHomePage();
}
