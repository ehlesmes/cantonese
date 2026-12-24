import {
  DEFAULT_USER_SETTINGS,
  type AppState,
  type SrsCard,
  type SrsCardMap,
} from "../../types/index.js";
import { createEmptyAppState, sanitizeSettings } from "../../utils/sync.js";

export const APP_STATE_STORAGE_KEY = "cantonese_hbl_state_v2";

function parseSrsCard(value: unknown): SrsCard | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  return {
    interval: Number(obj["interval"]) || 0,
    ease: Number(obj["ease"]) || 2.5,
    reps: Number(obj["reps"]) || 0,
    lapses: Number(obj["lapses"]) || 0,
    due: Number(obj["due"]) || 0,
    lastReviewed: Number(obj["lastReviewed"]) || 0,
  };
}

function parseSrsObject(raw: unknown): SrsCardMap {
  const out: SrsCardMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const card = parseSrsCard(value);
    if (card) out[id] = card;
  }
  return out;
}

function parseStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).filter((v): v is string => typeof v === "string");
}

export function getAppState(): AppState {
  if (typeof window === "undefined") {
    return createEmptyAppState(0);
  }
  try {
    const raw = localStorage.getItem(APP_STATE_STORAGE_KEY);
    if (!raw) return createEmptyAppState(0);
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return createEmptyAppState(0);
    }
    const obj = parsed as Record<string, unknown>;
    return {
      completedStories: parseStringList(obj["completedStories"]),
      srs: parseSrsObject(obj["srs"]),
      savedWords: parseStringList(obj["savedWords"]),
      skippedWords: parseStringList(obj["skippedWords"]),
      settings: sanitizeSettings(obj["settings"]),
      updatedAt: typeof obj["updatedAt"] === "number" ? obj["updatedAt"] : 0,
    };
  } catch (err) {
    console.error("Failed to read app state:", err);
    return createEmptyAppState(0);
  }
}

export function saveAppState(state: AppState): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error("Failed to save app state:", err);
    return false;
  }
}

export function clearAppState(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(APP_STATE_STORAGE_KEY);
}

export function exportAppStateJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedAppStateJson(jsonStr: string): AppState | null {
  try {
    const parsed = JSON.parse(jsonStr) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    return {
      completedStories: parseStringList(obj["completedStories"]),
      srs: parseSrsObject(obj["srs"]),
      savedWords: parseStringList(obj["savedWords"]),
      skippedWords: parseStringList(obj["skippedWords"]),
      settings:
        obj["settings"] !== undefined
          ? sanitizeSettings(obj["settings"])
          : { ...DEFAULT_USER_SETTINGS },
      updatedAt: typeof obj["updatedAt"] === "number" ? obj["updatedAt"] : 0,
    };
  } catch {
    return null;
  }
}
