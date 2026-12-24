import {
  DEFAULT_USER_SETTINGS,
  type AppState,
  type CompactSyncPayload,
  type SrsCard,
  type SrsCardMap,
  type UserSettings,
} from "../types/index.js";

export function createEmptyAppState(nowMs: number = 0): AppState {
  return {
    completedStories: [],
    srs: {},
    savedWords: [],
    skippedWords: [],
    settings: { ...DEFAULT_USER_SETTINGS },
    updatedAt: nowMs,
  };
}

function readBoolSetting(
  obj: Record<string, unknown>,
  key: keyof UserSettings,
): boolean {
  return typeof obj[key] === "boolean"
    ? obj[key]
    : (DEFAULT_USER_SETTINGS[key] as boolean);
}

export function sanitizeSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_USER_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const dailyRaw = Number(obj["dailySessionSize"]);
  const dailySessionSize =
    Number.isFinite(dailyRaw) && dailyRaw >= 5 && dailyRaw <= 100
      ? Math.round(dailyRaw)
      : DEFAULT_USER_SETTINGS.dailySessionSize;

  const rateRaw = Number(obj["playbackRate"]);
  const playbackRate =
    rateRaw === 0.75 || rateRaw === 1 || rateRaw === 1.25
      ? rateRaw
      : DEFAULT_USER_SETTINGS.playbackRate;

  return {
    dailySessionSize,
    showJyutping: readBoolSetting(obj, "showJyutping"),
    showEnglish: readBoolSetting(obj, "showEnglish"),
    blindListen: readBoolSetting(obj, "blindListen"),
    showSwc: readBoolSetting(obj, "showSwc"),
    playbackRate,
    unlockAllVocab: readBoolSetting(obj, "unlockAllVocab"),
  };
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export function base64UrlToBytes(str: string): Uint8Array {
  let cleanStr = str.replace(/-/g, "+").replace(/_/g, "/");
  while (cleanStr.length % 4) {
    cleanStr += "=";
  }
  const binary = atob(cleanStr);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressData(jsonStr: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(jsonStr);
  if (typeof CompressionStream !== "undefined") {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    const compressed = stream.pipeThrough(
      new CompressionStream("deflate") as unknown as TransformStream<
        Uint8Array,
        Uint8Array
      >,
    );
    const buffer = await new Response(compressed).arrayBuffer();
    return new Uint8Array(buffer);
  }
  return bytes;
}

async function decompressData(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream !== "undefined") {
    try {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      });
      const decompressed = stream.pipeThrough(
        new DecompressionStream("deflate") as unknown as TransformStream<
          Uint8Array,
          Uint8Array
        >,
      );
      const buffer = await new Response(decompressed).arrayBuffer();
      return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      // Fallback to raw UTF-8
    }
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function packSrsMap(
  srs: SrsCardMap,
): Record<string, [number, number, number, number, number, number]> {
  const out: Record<string, [number, number, number, number, number, number]> =
    {};
  for (const [id, c] of Object.entries(srs)) {
    out[id] = [
      c.interval,
      Math.round(c.ease * 100),
      c.reps,
      c.lapses,
      c.due,
      c.lastReviewed,
    ];
  }
  return out;
}

function unpackSrsTuple(val: unknown): SrsCard | null {
  if (!Array.isArray(val) || val.length < 6) return null;
  return {
    interval: Number(val[0]) || 0,
    ease: Math.round(Number(val[1]) || 250) / 100,
    reps: Number(val[2]) || 0,
    lapses: Number(val[3]) || 0,
    due: Number(val[4]) || 0,
    lastReviewed: Number(val[5]) || 0,
  };
}

function unpackSrsMap(raw: unknown): SrsCardMap {
  const out: SrsCardMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;

  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    const card = unpackSrsTuple(val);
    if (card) out[id] = card;
  }
  return out;
}

function filterStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return (raw as unknown[]).filter(
    (item): item is string => typeof item === "string",
  );
}

export async function serializeState(
  state: AppState,
  timestamp: number = state.updatedAt,
): Promise<string> {
  const payload: CompactSyncPayload = {
    v: 2,
    cs: state.completedStories,
    sr: packSrsMap(state.srs),
    sw: state.savedWords,
    sk: state.skippedWords,
    st: state.settings,
    t: timestamp,
  };
  const bytes = await compressData(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

export async function deserializeState(
  serializedStr: string,
): Promise<AppState | null> {
  if (typeof serializedStr !== "string" || !serializedStr.trim()) {
    return null;
  }
  try {
    const clean = serializedStr
      .trim()
      .replace(/ /g, "+")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    const bytes = base64UrlToBytes(clean);
    const jsonStr = await decompressData(bytes);
    const parsed = JSON.parse(jsonStr) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (obj["v"] !== 2) return null;

    const hasSettings = obj["st"] !== undefined;
    return {
      completedStories: filterStringArray(obj["cs"]),
      srs: unpackSrsMap(obj["sr"]),
      savedWords: filterStringArray(obj["sw"]),
      skippedWords: filterStringArray(obj["sk"]),
      settings: hasSettings
        ? sanitizeSettings(obj["st"])
        : { ...DEFAULT_USER_SETTINGS },
      updatedAt: hasSettings && typeof obj["t"] === "number" ? obj["t"] : 0,
    };
  } catch {
    return null;
  }
}

function pickNewerCard(a: SrsCard, b: SrsCard): SrsCard {
  if (b.lastReviewed > a.lastReviewed) return b;
  if (a.lastReviewed > b.lastReviewed) return a;
  return b.reps >= a.reps ? b : a;
}

export function mergeStates(local: AppState, imported: AppState): AppState {
  const completedStories = [
    ...new Set([...local.completedStories, ...imported.completedStories]),
  ].sort();

  const skippedWords = [
    ...new Set([...local.skippedWords, ...imported.skippedWords]),
  ].sort();
  const skippedSet = new Set(skippedWords);

  const savedWords = [...new Set([...local.savedWords, ...imported.savedWords])]
    .filter((w) => !skippedSet.has(w))
    .sort();

  const srs: SrsCardMap = {};
  const allIds = new Set([
    ...Object.keys(local.srs),
    ...Object.keys(imported.srs),
  ]);
  for (const id of allIds) {
    const a = local.srs[id];
    const b = imported.srs[id];
    if (a && b) {
      srs[id] = pickNewerCard(a, b);
    } else {
      srs[id] = (a ?? b)!;
    }
  }

  return {
    completedStories,
    srs,
    savedWords,
    skippedWords,
    settings:
      imported.updatedAt > local.updatedAt
        ? { ...imported.settings }
        : { ...local.settings },
    updatedAt: Math.max(local.updatedAt, imported.updatedAt),
  };
}

export function extractRTCToken(tokenRaw: string): string {
  try {
    const url = new URL(tokenRaw);
    return url.searchParams.get("rtc") || tokenRaw;
  } catch {
    return tokenRaw;
  }
}

export interface MergeMetrics {
  stories: { local: number; merged: number };
  srs: { local: number; merged: number };
  savedWords: { local: number; merged: number };
}

export function calculateMergeMetrics(
  local: AppState,
  imported: AppState,
): MergeMetrics {
  const merged = mergeStates(local, imported);
  return {
    stories: {
      local: local.completedStories.length,
      merged: merged.completedStories.length,
    },
    srs: {
      local: Object.keys(local.srs).length,
      merged: Object.keys(merged.srs).length,
    },
    savedWords: {
      local: local.savedWords.length,
      merged: merged.savedWords.length,
    },
  };
}
