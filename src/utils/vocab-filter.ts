import type {
  AppState,
  StoryIndexItem,
  StorySource,
  VocabEntry,
  WordMasteryStatus,
} from "../types/index.js";
import { getUnlockedWordIds, getWordStatus } from "./srs.js";

export interface StoryFilterOptions {
  level: number | "all";
  source?: StorySource | "all";
  adultOnly: boolean;
  verifiedOnly: boolean;
  hideCompleted: boolean;
  query: string;
}

function matchesStoryQuery(story: StoryIndexItem, q: string): boolean {
  if (!q) return true;
  return (
    story.titleC.toLowerCase().includes(q) ||
    story.titleE.toLowerCase().includes(q) ||
    story.id.toLowerCase().includes(q)
  );
}

export function filterStories(
  stories: StoryIndexItem[],
  completedStories: string[],
  options: StoryFilterOptions,
): StoryIndexItem[] {
  const completed = new Set(completedStories);
  const q = options.query.trim().toLowerCase();
  const sourceFilter = options.source ?? "all";

  return stories.filter((story) => {
    if (options.level !== "all" && story.level !== options.level) return false;
    if (sourceFilter !== "all" && (story.source ?? "hbl") !== sourceFilter) {
      return false;
    }
    if (options.adultOnly && !story.adult) return false;
    if (options.verifiedOnly && !story.verifTransl) return false;
    if (options.hideCompleted && completed.has(story.id)) return false;
    return matchesStoryQuery(story, q);
  });
}

export interface VocabFilterOptions {
  scope: "core" | "saved" | "all";
  status: WordMasteryStatus | "all";
  query: string;
}

export interface VocabExplorerRow {
  entry: VocabEntry;
  status: WordMasteryStatus;
}

export function filterVocabEntries(
  vocab: VocabEntry[],
  storiesIndex: StoryIndexItem[],
  state: AppState,
  options: VocabFilterOptions,
): VocabExplorerRow[] {
  const unlocked = getUnlockedWordIds(storiesIndex, state, vocab);
  const saved = new Set(state.savedWords);
  const skipped = new Set(state.skippedWords);
  const q = options.query.trim().toLowerCase();
  const rows: VocabExplorerRow[] = [];

  for (const entry of vocab) {
    if (options.scope === "core" && !entry.isCore) continue;
    if (
      options.scope === "saved" &&
      !saved.has(entry.id) &&
      !state.srs[entry.id]
    )
      continue;

    const status = getWordStatus(entry.id, state, unlocked, skipped);
    if (options.status !== "all" && status !== options.status) continue;

    if (q && !matchesVocabQuery(entry, q)) continue;
    rows.push({ entry, status });
  }

  return rows;
}

function matchesVocabQuery(entry: VocabEntry, queryLower: string): boolean {
  if (entry.id.toLowerCase().includes(queryLower)) return true;
  if (entry.jp.toLowerCase().includes(queryLower)) return true;
  if (entry.gloss.toLowerCase().includes(queryLower)) return true;
  return entry.altGlosses.some((g) => g.toLowerCase().includes(queryLower));
}
