import type {
  StoryDetail,
  StoryIndexItem,
  StorySentence,
  StoryToken,
} from "../../src/types/index.js";
import { hasCjk } from "./hbl-transform.js";

export interface CantoDictEntry {
  jp: string;
  gloss: string;
}

export interface ParsedSbcPage {
  pg: number;
  c: string;
  swc: string;
  e: string;
}

export interface ParsedSbcStory {
  rawId: string;
  id: string;
  level: number;
  titleC: string;
  titleE: string;
  author: string;
  illustrator: string;
  translator: string;
  narrator: string;
  license: string;
  sourceUrl: string;
  pages: ParsedSbcPage[];
}

export const EXTRA_CANTO_ENTRIES: Record<string, CantoDictEntry> = {
  响: { jp: "hoeng2", gloss: "at; in (colloquial variant of 喺)" },
  哞: { jp: "mou1", gloss: "moo (sound of a cow)" },
  噅: { jp: "fai1", gloss: "whinny; neigh" },
  擝: { jp: "mang1", gloss: "pull; tug" },
  斫: { jp: "zoek3", gloss: "chop; hack" },
  氊: { jp: "zin1", gloss: "felt; blanket" },
  綑: { jp: "kwan2", gloss: "bind; tie up" },
  "𢫏": { jp: "kam2", gloss: "cover; lid over" },
};

function decodeHtmlEntities(input: string): string {
  return input
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&nbsp;", " ");
}

function cleanHtmlText(fragment: string): string {
  return decodeHtmlEntities(fragment.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function extractFirstMatch(text: string, re: RegExp): string {
  const m = text.match(re);
  return m?.[1] ? cleanHtmlText(m[1]) : "";
}

function parseColophonField(html: string, label: string): string {
  const re = new RegExp(
    `<span class="colophon-heading">${label}:</span>\\s*([^<]+)`,
  );
  return extractFirstMatch(html, re);
}

export function parseSbcLicense(html: string): string {
  const m = html.match(
    /creativecommons\.org\/licenses\/([a-z-]+)\/([0-9.]+)\//,
  );
  if (!m?.[1] || !m[2]) return "CC BY 4.0";
  return `CC ${m[1].toUpperCase()} ${m[2]}`;
}

export function parseSbcStoryHtml(
  rawId: string,
  yueHtml: string,
): ParsedSbcStory {
  const h1 = extractFirstMatch(yueHtml, /<h1>([\s\S]*?)<\/h1>/);
  const h1Raw = yueHtml.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? "";
  const titleC =
    extractFirstMatch(h1Raw, /<span class="l1">([\s\S]*?)<\/span>/) || h1;
  const titleSwc = extractFirstMatch(
    h1Raw,
    /<span class="l2">([\s\S]*?)<\/span>/,
  );
  const titleE = extractFirstMatch(
    h1Raw,
    /<span class="l3">([\s\S]*?)<\/span>/,
  );

  const lvlMatch = yueHtml.match(/\/level(\d+)/);
  const level = lvlMatch?.[1] ? Number(lvlMatch[1]) : 1;

  const pages: ParsedSbcPage[] = [
    { pg: 1, c: titleC, swc: titleSwc, e: titleE },
  ];

  const pageRe =
    /<div id="text(\d+)" class="columns">([\s\S]*?)(?=<div id="text\d+" class="columns">|<div id="colophon"|$)/g;
  for (const match of yueHtml.matchAll(pageRe)) {
    const pg = Number(match[1]);
    const block = match[2]!;
    const c = extractFirstMatch(
      block,
      /class="[^"]*\bl1\b[^"]*"><h3>([\s\S]*?)<\/h3>/,
    );
    const swc = extractFirstMatch(
      block,
      /class="[^"]*\bl2\b[^"]*"><h3>([\s\S]*?)<\/h3>/,
    );
    const e = extractFirstMatch(
      block,
      /class="[^"]*\bl3\b[^"]*"><h3>([\s\S]*?)<\/h3>/,
    );
    if (c) {
      pages.push({ pg, c, swc, e });
    }
  }

  return {
    rawId,
    id: `sbc-${rawId}`,
    level,
    titleC,
    titleE,
    author: parseColophonField(yueHtml, "作者"),
    illustrator: parseColophonField(yueHtml, "插圖"),
    translator: parseColophonField(yueHtml, "譯文"),
    narrator: parseColophonField(yueHtml, "配音"),
    license: parseSbcLicense(yueHtml),
    sourceUrl: `https://www.storybookscanada.ca/stories/yue/${rawId}/`,
    pages,
  };
}

export function cleanDictGloss(rawGlosses: string): string {
  const parts = rawGlosses
    .split("/")
    .map((g) => g.trim())
    .filter(
      (g) =>
        g.length > 0 &&
        !g.startsWith("CL:") &&
        !g.startsWith("variant of") &&
        !g.startsWith("old variant of"),
    );
  const picked = parts[0] ?? rawGlosses.split("/")[0]!.trim();
  return picked.replace(/^\([^)]+\)\s*/, "").trim() || picked;
}

export function parseCcCantoLines(text: string): Map<string, CantoDictEntry> {
  const map = new Map<string, CantoDictEntry>();
  const lineRe = /^(\S+)\s+\S+\s+\[[^\]]*\]\s+\{([^}]+)\}\s+\/(.+)\//;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const m = line.match(lineRe);
    if (!m?.[1] || !m[2] || !m[3]) continue;
    const trad = m[1];
    if (!map.has(trad)) {
      map.set(trad, { jp: m[2].trim(), gloss: cleanDictGloss(m[3]) });
    }
  }
  return map;
}

export function parseCantoReadingsLines(text: string): Map<string, string> {
  const map = new Map<string, string>();
  const lineRe = /^(\S+)\s+\S+\s+\[[^\]]*\]\s+\{([^}]+)\}/;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const m = line.match(lineRe);
    if (!m?.[1] || !m[2]) continue;
    const chars = [...m[1]];
    if (chars.length === 1 && !map.has(m[1])) {
      map.set(m[1], m[2].trim());
    }
  }
  return map;
}

export function tokenizeCantoneseSentence(
  text: string,
  dict: Map<string, CantoDictEntry>,
  charJp: Map<string, string>,
  maxWordLen: number = 6,
): StoryToken[] {
  const chars = [...text];
  const tokens: StoryToken[] = [];
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i]!;
    if (!hasCjk(ch)) {
      let j = i + 1;
      while (j < chars.length && !hasCjk(chars[j]!)) {
        j += 1;
      }
      const seg = chars.slice(i, j).join("").trim();
      if (seg) {
        tokens.push({ c: seg, jp: "", e: "" });
      }
      i = j;
      continue;
    }

    let matched: { word: string; entry: CantoDictEntry } | null = null;
    const limit = Math.min(maxWordLen, chars.length - i);
    for (let len = limit; len >= 1; len -= 1) {
      const candidate = chars.slice(i, i + len).join("");
      const entry = dict.get(candidate);
      if (entry) {
        matched = { word: candidate, entry };
        break;
      }
    }

    if (matched) {
      const { word, entry } = matched;
      const tok: StoryToken = { c: word, jp: entry.jp, e: entry.gloss };
      if (entry.gloss.length > 0) {
        tok.w = word;
      }
      tokens.push(tok);
      i += [...word].length;
    } else {
      const jp = charJp.get(ch) ?? "";
      tokens.push({ c: ch, jp, e: "" });
      i += 1;
    }
  }

  return tokens;
}

export function buildSbcAttribs(story: ParsedSbcStory): string {
  const parts: string[] = ["Storybooks Canada / African Storybook"];
  if (story.author) parts.push(`Text: ${story.author}`);
  if (story.illustrator) parts.push(`Illustrations: ${story.illustrator}`);
  if (story.translator) parts.push(`Translation: ${story.translator}`);
  if (story.narrator) parts.push(`Audio: ${story.narrator}`);
  return parts.join(" · ");
}

export function buildSbcStoryRecord(
  parsed: ParsedSbcStory,
  order: number,
  dict: Map<string, CantoDictEntry>,
  charJp: Map<string, string>,
  coreWordSet: Set<string>,
): { indexItem: StoryIndexItem; detail: StoryDetail } {
  const wordSet = new Set<string>();
  const sentences: StorySentence[] = parsed.pages.map((p) => {
    const tokens = tokenizeCantoneseSentence(p.c, dict, charJp);
    for (const tok of tokens) {
      if (tok.w) wordSet.add(tok.w);
    }
    const sentence: StorySentence = {
      sent: p.pg,
      pg: p.pg,
      c: p.c,
      e: p.e,
      verifTransl: true,
      tokens,
    };
    if (p.swc) {
      sentence.swc = p.swc;
    }
    return sentence;
  });

  const wordIds = [...wordSet];
  const top1000Ids = wordIds.filter((w) => coreWordSet.has(w));
  const attribs = buildSbcAttribs(parsed);
  const hasSwc = sentences.some((s) => Boolean(s.swc));

  const indexItem: StoryIndexItem = {
    id: parsed.id,
    order,
    level: parsed.level,
    titleC: parsed.titleC,
    titleE: parsed.titleE,
    adult: false,
    verifTransl: true,
    hasSwc,
    sentenceCount: sentences.length,
    wordIds,
    top1000Ids,
    hblUrl: parsed.sourceUrl,
    attribs,
    source: "sbc",
    license: parsed.license,
  };

  const detail: StoryDetail = {
    id: parsed.id,
    order,
    level: parsed.level,
    titleC: parsed.titleC,
    titleE: parsed.titleE,
    adult: false,
    verifTransl: true,
    hasSwc,
    hblUrl: parsed.sourceUrl,
    attribs,
    source: "sbc",
    license: parsed.license,
    top1000Ids,
    sentences,
  };

  return { indexItem, detail };
}
