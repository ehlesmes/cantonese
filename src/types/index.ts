export const AUDIO_BASE_URL =
  "https://ehlesmes.github.io/cantonese-audio/stories";

export const SYLLABLE_AUDIO_BASE_URL =
  "https://ehlesmes.github.io/cantonese-audio/syllables";

export type StorySource = "hbl" | "sbc";

export type SrsRating = "again" | "hard" | "good" | "easy";

export type WordMasteryStatus =
  "unseen" | "waiting" | "learning" | "mastered" | "skipped";

export interface SrsCard {
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  due: number;
  lastReviewed: number;
}

export type SrsCardMap = Record<string, SrsCard>;

export interface UserSettings {
  dailySessionSize: number;
  showJyutping: boolean;
  showEnglish: boolean;
  blindListen: boolean;
  showSwc: boolean;
  playbackRate: number;
  unlockAllVocab: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  dailySessionSize: 25,
  showJyutping: true,
  showEnglish: true,
  blindListen: false,
  showSwc: false,
  playbackRate: 1,
  unlockAllVocab: false,
};

export interface AppState {
  completedStories: string[];
  srs: SrsCardMap;
  savedWords: string[];
  skippedWords: string[];
  settings: UserSettings;
  updatedAt: number;
}

export interface CompactSyncPayload {
  v: 2;
  cs?: string[];
  sr?: Record<string, [number, number, number, number, number, number]>;
  sw?: string[];
  sk?: string[];
  st?: UserSettings;
  t?: number;
}

export interface StoryToken {
  c: string;
  jp: string;
  e: string;
  w?: string;
}

export interface StorySentence {
  sent: number;
  pg: number;
  c: string;
  e: string;
  verifTransl: boolean;
  swc?: string;
  tokens: StoryToken[];
}

export interface StoryIndexItem {
  id: string;
  order: number;
  level: number;
  titleC: string;
  titleE: string;
  adult: boolean;
  verifTransl: boolean;
  hasSwc: boolean;
  sentenceCount: number;
  wordIds: string[];
  top1000Ids: string[];
  hblUrl: string;
  attribs: string;
  source?: StorySource;
  license?: string;
}

export interface StoryDetail {
  id: string;
  order: number;
  level: number;
  titleC: string;
  titleE: string;
  adult: boolean;
  verifTransl: boolean;
  hasSwc: boolean;
  hblUrl: string;
  attribs: string;
  source?: StorySource;
  license?: string;
  top1000Ids: string[];
  sentences: StorySentence[];
}

export interface VocabExample {
  storyId: string;
  storyOrder: number;
  sent: number;
  c: string;
  jp: string;
  e: string;
}

export interface VocabEntry {
  id: string;
  rank: number;
  isCore: boolean;
  jp: string;
  gloss: string;
  altGlosses: string[];
  storyCount: number;
  examples: VocabExample[];
}

export interface VocabDataset {
  coreCount: number;
  totalCount: number;
  words: VocabEntry[];
}

export type VocabMetaEntry = Omit<VocabEntry, "examples">;

export interface VocabMetaDataset {
  coreCount: number;
  totalCount: number;
  words: VocabMetaEntry[];
}

export interface StoryReadiness {
  storyId: string;
  totalWords: number;
  knownWords: number;
  unseenCoreCount: number;
  readinessPct: number;
}

export interface ReviewCardItem {
  word: VocabEntry;
  kind: "due" | "new";
  example: VocabExample | null;
}

export interface SDPCoordinates {
  t: "o" | "a";
  u: string;
  p: string;
  f: string;
  c: [string, number][];
}

export type GrammarCategory =
  | "foundations"
  | "verbs-questions"
  | "nouns-connectors"
  | "location-aspect"
  | "particles";

export interface GrammarExternalLink {
  label: string;
  source: "Open Cantonese" | "Wikipedia";
  url: string;
}

export interface GrammarGlossTokenRule {
  token: string;
  glossIncludes: string[];
  sentenceFinalOnly?: boolean;
}

export interface GrammarMatchRule {
  tokens?: string[];
  excludeTokens?: string[];
  sentenceFinalTokens?: string[];
  nonFinalTokens?: string[];
  glossTokens?: GrammarGlossTokenRule[];
  tokenSuffixes?: string[];
  aNotAPattern?: boolean;
}

export interface GrammarConcept {
  slug: string;
  order: number;
  category: GrammarCategory;
  title: string;
  markers: string[];
  shortHint: string;
  pattern: string;
  explanation: string[];
  notes?: string[];
  matchRule?: GrammarMatchRule;
  externalLinks: GrammarExternalLink[];
}

export interface CuratedExampleRef {
  storyId: string;
  sent: number;
  tokens: string[];
}

export interface GrammarStoryExample {
  storyId: string;
  storyOrder: number;
  storyTitleC: string;
  storyTitleE: string;
  sent: number;
  c: string;
  jp: string;
  e: string;
  matchedTokens: string[];
}

export interface StoryGrammarHit {
  slug: string;
  title: string;
  markers: string[];
  shortHint: string;
  matchedTokens: string[];
}
