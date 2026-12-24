import fs from "node:fs";
import path from "node:path";
import {
  buildHblDataset,
  parseColumnarRows,
  type ColumnarJson,
  type RawBook,
  type RawChar,
  type RawGloss,
  type RawMand,
  type RawSent,
  type SpokenRefItem,
} from "./lib/hbl-transform.js";

const BASE_URL = "https://chinvocab.com/hbl/data";

async function loadJson<T>(
  filename: string,
  cacheDir: string | null,
): Promise<T> {
  if (cacheDir) {
    const localPath = path.join(cacheDir, filename);
    if (fs.existsSync(localPath)) {
      return JSON.parse(fs.readFileSync(localPath, "utf-8")) as T;
    }
  }
  const resp = await fetch(`${BASE_URL}/${filename}`);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${filename}: HTTP ${resp.status}`);
  }
  return (await resp.json()) as T;
}

function getCacheDirArg(argv: string[]): string | null {
  const idx = argv.indexOf("--cache");
  if (idx >= 0 && argv[idx + 1]) {
    return argv[idx + 1]!;
  }
  return null;
}

async function main(): Promise<void> {
  const cacheDir = getCacheDirArg(process.argv.slice(2));
  const rootDir = process.cwd();

  console.log(
    cacheDir
      ? `Loading HBL raw JSON from cache: ${cacheDir}`
      : `Fetching HBL raw JSON from ${BASE_URL}`,
  );

  const [booksRaw, sentsRaw, mandRaw, glossesRaw, charsRaw] = await Promise.all(
    [
      loadJson<ColumnarJson>("books.json", cacheDir),
      loadJson<ColumnarJson>("sents.json", cacheDir),
      loadJson<ColumnarJson>("mand.json", cacheDir),
      loadJson<ColumnarJson>("glosses.json", cacheDir),
      loadJson<ColumnarJson>("chars.json", cacheDir),
    ],
  );

  const refPath = path.join(rootDir, "content", "reference_top1000.json");
  const spokenRef = fs.existsSync(refPath)
    ? (JSON.parse(fs.readFileSync(refPath, "utf-8")) as SpokenRefItem[])
    : [];

  const dataset = buildHblDataset({
    books: parseColumnarRows<RawBook>(booksRaw),
    sents: parseColumnarRows<RawSent>(sentsRaw),
    mand: parseColumnarRows<RawMand>(mandRaw),
    glosses: parseColumnarRows<RawGloss>(glossesRaw),
    chars: parseColumnarRows<RawChar>(charsRaw),
    spokenRef,
  });

  const srcDataDir = path.join(rootDir, "src", "data");
  const srcStoriesDir = path.join(srcDataDir, "stories");
  const pubDataDir = path.join(rootDir, "public", "data");

  fs.mkdirSync(srcStoriesDir, { recursive: true });
  fs.mkdirSync(pubDataDir, { recursive: true });

  fs.writeFileSync(
    path.join(srcDataDir, "stories-index.json"),
    JSON.stringify(dataset.storiesIndex),
  );
  fs.writeFileSync(
    path.join(pubDataDir, "stories-index.json"),
    JSON.stringify(dataset.storiesIndex),
  );
  fs.writeFileSync(
    path.join(pubDataDir, "vocab.json"),
    JSON.stringify(dataset.vocab),
  );
  fs.writeFileSync(
    path.join(pubDataDir, "vocab-meta.json"),
    JSON.stringify({
      coreCount: dataset.vocab.coreCount,
      totalCount: dataset.vocab.totalCount,
      words: dataset.vocab.words.map(({ examples: _examples, ...meta }) => {
        void _examples;
        return meta;
      }),
    }),
  );

  for (const [id, detail] of Object.entries(dataset.storiesById)) {
    fs.writeFileSync(
      path.join(srcStoriesDir, `${id}.json`),
      JSON.stringify(detail),
    );
  }

  console.log(
    `Imported ${dataset.storiesIndex.length} stories and ${dataset.vocab.totalCount} words (${dataset.vocab.coreCount} Core Top-1000).`,
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
