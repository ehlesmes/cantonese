import fs from "node:fs";
import path from "node:path";
import type {
  StoryDetail,
  StoryIndexItem,
  StorySentence,
  VocabDataset,
} from "../src/types/index.js";
import {
  parseColumnarRows,
  type ColumnarJson,
  type RawChar,
} from "./lib/hbl-transform.js";
import {
  buildVocabDataset,
  collectWordStats,
  type SpokenRefItem,
} from "./lib/hbl-vocab.js";
import {
  buildHblWordDict,
  buildSbcStoryRecord,
  EXTRA_CANTO_ENTRIES,
  parseCantoReadingsLines,
  parseCcCantoLines,
  parseSbcStoryHtml,
  type CantoDictEntry,
} from "./lib/sbc-transform.js";

function getArg(argv: string[], flag: string): string | null {
  const idx = argv.indexOf(flag);
  return idx >= 0 && argv[idx + 1] ? argv[idx + 1]! : null;
}

function loadDictionary(
  hblDetails: StoryDetail[],
  ccCantoPath: string | null,
  readingsPath: string | null,
  hblCharsPath: string | null,
): { dict: Map<string, CantoDictEntry>; charJp: Map<string, string> } {
  const charJp = readingsPath
    ? parseCantoReadingsLines(fs.readFileSync(readingsPath, "utf-8"))
    : new Map<string, string>();

  if (hblCharsPath && fs.existsSync(hblCharsPath)) {
    const rawChars = parseColumnarRows<RawChar>(
      JSON.parse(fs.readFileSync(hblCharsPath, "utf-8")) as ColumnarJson,
    );
    for (const row of rawChars) {
      const ch = row.C.trim();
      const jp = row.jyutping.trim();
      if ([...ch].length === 1 && jp) {
        charJp.set(ch, jp);
      }
    }
  }

  const dict = ccCantoPath
    ? parseCcCantoLines(fs.readFileSync(ccCantoPath, "utf-8"), charJp)
    : new Map<string, CantoDictEntry>();

  // Overlay verified pure-CJK HBL words (never reading merged vocab.json!)
  for (const [word, entry] of buildHblWordDict(hblDetails).entries()) {
    dict.set(word, entry);
  }

  // Apply explicit Cantonese overrides last so re-runs are 100% idempotent
  for (const [word, entry] of Object.entries(EXTRA_CANTO_ENTRIES)) {
    dict.set(word, entry);
    if ([...word].length === 1) {
      charJp.set(word, entry.jp);
    }
  }
  return { dict, charJp };
}

function mergeByLevel(
  hblOnlyIndex: StoryIndexItem[],
  sbcIndexItems: StoryIndexItem[],
  detailsById: Map<string, StoryDetail>,
): StoryIndexItem[] {
  const levels = [
    ...new Set([
      ...hblOnlyIndex.map((s) => s.level),
      ...sbcIndexItems.map((s) => s.level),
    ]),
  ].sort((a, b) => a - b);

  const merged: StoryIndexItem[] = [];
  for (const lvl of levels) {
    const hblLevel = hblOnlyIndex.filter((s) => s.level === lvl);
    const sbcLevel = sbcIndexItems
      .filter((s) => s.level === lvl)
      .sort(
        (a, b) => a.sentenceCount - b.sentenceCount || a.id.localeCompare(b.id),
      );
    merged.push(...hblLevel, ...sbcLevel);
  }

  merged.forEach((item, idx) => {
    item.order = idx + 1;
    detailsById.get(item.id)!.order = idx + 1;
  });
  return merged;
}

function writeMergedOutputs(
  rootDir: string,
  mergedIndex: StoryIndexItem[],
  detailsById: Map<string, StoryDetail>,
  vocab: VocabDataset,
): void {
  const srcDataDir = path.join(rootDir, "src", "data");
  const srcStoriesDir = path.join(srcDataDir, "stories");
  const pubDataDir = path.join(rootDir, "public", "data");
  const finalCoreSet = new Set(
    vocab.words.filter((w) => w.isCore).map((w) => w.id),
  );

  for (const item of mergedIndex) {
    item.top1000Ids = item.wordIds.filter((w) => finalCoreSet.has(w));
    const detail = detailsById.get(item.id)!;
    detail.top1000Ids = item.top1000Ids;
    fs.writeFileSync(
      path.join(srcStoriesDir, `${item.id}.json`),
      JSON.stringify(detail),
    );
  }

  fs.writeFileSync(
    path.join(srcDataDir, "stories-index.json"),
    JSON.stringify(mergedIndex),
  );
  fs.writeFileSync(
    path.join(pubDataDir, "stories-index.json"),
    JSON.stringify(mergedIndex),
  );
  fs.writeFileSync(path.join(pubDataDir, "vocab.json"), JSON.stringify(vocab));
  fs.writeFileSync(
    path.join(pubDataDir, "vocab-meta.json"),
    JSON.stringify({
      coreCount: vocab.coreCount,
      totalCount: vocab.totalCount,
      words: vocab.words.map(({ examples: _examples, ...meta }) => {
        void _examples;
        return meta;
      }),
    }),
  );
}

function loadHblDetails(
  srcStoriesDir: string,
  hblOnlyIndex: StoryIndexItem[],
): StoryDetail[] {
  return hblOnlyIndex.map((hbl) => {
    const detail = JSON.parse(
      fs.readFileSync(path.join(srcStoriesDir, `${hbl.id}.json`), "utf-8"),
    ) as StoryDetail;
    return {
      ...detail,
      source: "hbl" as const,
      license: detail.license ?? "CC BY 4.0",
    };
  });
}

function parseSbcRecords(
  sbcDir: string,
  dict: Map<string, CantoDictEntry>,
  charJp: Map<string, string>,
) {
  return fs
    .readdirSync(sbcDir)
    .filter((d) => /^\d{4}$/.test(d))
    .sort()
    .map((rawId) => {
      const html = fs.readFileSync(
        path.join(sbcDir, rawId, "index.html"),
        "utf-8",
      );
      return buildSbcStoryRecord(
        parseSbcStoryHtml(rawId, html),
        0,
        dict,
        charJp,
        new Set(),
      );
    });
}

function main(): void {
  const argv = process.argv.slice(2);
  const sbcDir = getArg(argv, "--sbc-dir");
  if (!sbcDir) {
    throw new Error("Missing required --sbc-dir <path-to-stories-yue>");
  }

  const rootDir = process.cwd();
  const srcDataDir = path.join(rootDir, "src", "data");
  const existingIndex = JSON.parse(
    fs.readFileSync(path.join(srcDataDir, "stories-index.json"), "utf-8"),
  ) as StoryIndexItem[];

  const hblOnlyIndex = existingIndex
    .filter((s) => s.source !== "sbc" && !s.id.startsWith("sbc-"))
    .map((s) => ({
      ...s,
      source: "hbl" as const,
      license: s.license ?? "CC BY 4.0",
    }));
  const hblDetails = loadHblDetails(
    path.join(srcDataDir, "stories"),
    hblOnlyIndex,
  );
  const { dict, charJp } = loadDictionary(
    hblDetails,
    getArg(argv, "--cccanto"),
    getArg(argv, "--readings"),
    getArg(argv, "--hbl-chars"),
  );
  const sbcRecords = parseSbcRecords(sbcDir, dict, charJp);

  const detailsById = new Map<string, StoryDetail>([
    ...hblDetails.map((d): [string, StoryDetail] => [d.id, d]),
    ...sbcRecords.map((r): [string, StoryDetail] => [r.indexItem.id, r.detail]),
  ]);

  const mergedIndex = mergeByLevel(
    hblOnlyIndex,
    sbcRecords.map((r) => r.indexItem),
    detailsById,
  );
  const sentencesByBook = new Map<string, StorySentence[]>(
    mergedIndex.map((s) => [s.id, detailsById.get(s.id)!.sentences]),
  );
  const refPath = path.join(rootDir, "content", "reference_top1000.json");
  const spokenRef = fs.existsSync(refPath)
    ? (JSON.parse(fs.readFileSync(refPath, "utf-8")) as SpokenRefItem[])
    : [];
  const vocab = buildVocabDataset(
    collectWordStats(
      mergedIndex.map((s) => s.id),
      sentencesByBook,
    ),
    spokenRef,
    1000,
  );

  writeMergedOutputs(rootDir, mergedIndex, detailsById, vocab);
  console.log(
    `Merged ${hblOnlyIndex.length} HBL + ${sbcRecords.length} Storybooks Canada = ${mergedIndex.length} stories, ${vocab.totalCount} words (${vocab.coreCount} Core Top-1000).`,
  );
}

main();
