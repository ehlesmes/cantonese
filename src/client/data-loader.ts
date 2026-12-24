import type {
  StoryIndexItem,
  VocabDataset,
  VocabMetaDataset,
} from "../types/index.js";

let cachedStoriesIndex: Promise<StoryIndexItem[]> | null = null;
let cachedVocab: Promise<VocabDataset> | null = null;
let cachedVocabMeta: Promise<VocabMetaDataset> | null = null;

export function getBasePath(): string {
  const base = import.meta.env.BASE_URL;
  return base.endsWith("/") ? base.slice(0, -1) : base;
}

export function loadStoriesIndex(): Promise<StoryIndexItem[]> {
  if (!cachedStoriesIndex) {
    const url = `${getBasePath()}/data/stories-index.json`;
    cachedStoriesIndex = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to load stories index (${res.status})`);
        }
        return (await res.json()) as StoryIndexItem[];
      })
      .catch((err: unknown) => {
        cachedStoriesIndex = null;
        throw err;
      });
  }
  return cachedStoriesIndex;
}

export function loadVocabMeta(): Promise<VocabMetaDataset> {
  if (!cachedVocabMeta) {
    const url = `${getBasePath()}/data/vocab-meta.json`;
    cachedVocabMeta = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to load vocabulary metadata (${res.status})`);
        }
        return (await res.json()) as VocabMetaDataset;
      })
      .catch((err: unknown) => {
        cachedVocabMeta = null;
        throw err;
      });
  }
  return cachedVocabMeta;
}

export function loadVocabDataset(): Promise<VocabDataset> {
  if (!cachedVocab) {
    const url = `${getBasePath()}/data/vocab.json`;
    cachedVocab = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to load vocabulary (${res.status})`);
        }
        return (await res.json()) as VocabDataset;
      })
      .catch((err: unknown) => {
        cachedVocab = null;
        throw err;
      });
  }
  return cachedVocab;
}
