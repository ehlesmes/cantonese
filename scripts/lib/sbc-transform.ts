import type {
  StoryDetail,
  StoryIndexItem,
  StorySentence,
  StoryToken,
} from "../../src/types/index.js";
import { hasCjk } from "./hbl-transform.js";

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

export interface SbcAnnotatedSentence {
  sent: number;
  tokens: StoryToken[];
}

export interface SbcStoryAnnotation {
  id: string;
  sentences: SbcAnnotatedSentence[];
}

const PURE_CJK_RE = /^\p{Script=Han}+$/u;
const JYUTPING_SYL_RE =
  /^(?:(?:ng|gw|kw|[bpmfdtnlgkhwzcsj])?(?:aa(?:ng|[iukmnpt])?|a(?:ng|[iukmnpt])|e(?:ng|[iukmnpt])?|eo[int]|i(?:ng|[ukmnpt])?|o(?:ng|[iukmnpt])?|oe(?:ng|[kt])?|u(?:ng|[ikmnt])?|yu[nt]?)|m|ng)[1-6]$/;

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

export function buildSbcAttribs(story: ParsedSbcStory): string {
  const parts: string[] = ["Storybooks Canada / African Storybook"];
  if (story.author) parts.push(`Text: ${story.author}`);
  if (story.illustrator) parts.push(`Illustrations: ${story.illustrator}`);
  if (story.translator) parts.push(`Translation: ${story.translator}`);
  if (story.narrator) parts.push(`Audio: ${story.narrator}`);
  return parts.join(" · ");
}

function normalizeToken(
  storyId: string,
  sentNum: number,
  tok: StoryToken,
): StoryToken {
  const c = tok.c.trim();
  if (!c) {
    throw new Error(`${storyId} sent ${sentNum}: empty token`);
  }
  const jp = tok.jp.trim().toLowerCase();
  const e = tok.e.trim();
  if (!hasCjk(c)) {
    return { c, jp: "", e: "" };
  }
  if (!PURE_CJK_RE.test(c)) {
    throw new Error(
      `${storyId} sent ${sentNum}: CJK token "${c}" contains non-CJK characters`,
    );
  }
  const syls = jp.split(/\s+/).filter(Boolean);
  const charCount = [...c].length;
  if (syls.length !== charCount || syls.some((s) => !JYUTPING_SYL_RE.test(s))) {
    throw new Error(
      `${storyId} sent ${sentNum}: invalid Jyutping "${tok.jp}" for "${c}"`,
    );
  }
  if (!e) {
    throw new Error(
      `${storyId} sent ${sentNum}: missing English gloss for "${c}"`,
    );
  }
  return { c, jp: syls.join(" "), e, w: c };
}

export function validateSentenceTokens(
  storyId: string,
  page: ParsedSbcPage,
  rawTokens: StoryToken[] | undefined,
): StoryToken[] {
  if (!rawTokens || rawTokens.length === 0) {
    throw new Error(
      `${storyId} sent ${page.pg}: missing hand-annotated tokens`,
    );
  }
  const normalized = rawTokens.map((t) => normalizeToken(storyId, page.pg, t));
  const expected = page.c.replace(/\s+/g, "");
  const actual = normalized
    .map((t) => t.c)
    .join("")
    .replace(/\s+/g, "");
  if (actual !== expected) {
    throw new Error(
      `${storyId} sent ${page.pg}: token mismatch ("${actual}" !== "${expected}")`,
    );
  }
  return normalized;
}

function indexAnnotationSentences(
  storyId: string,
  annotation: SbcStoryAnnotation,
  expectedCount: number,
): Map<number, StoryToken[]> {
  if (annotation.id !== storyId) {
    throw new Error(
      `${storyId}: annotation id mismatch ("${annotation.id}" !== "${storyId}")`,
    );
  }
  const bySent = new Map<number, StoryToken[]>();
  for (const s of annotation.sentences) {
    if (bySent.has(s.sent)) {
      throw new Error(`${storyId}: duplicate annotation for sent ${s.sent}`);
    }
    bySent.set(s.sent, s.tokens);
  }
  if (bySent.size !== expectedCount) {
    throw new Error(
      `${storyId}: sentence count mismatch (${bySent.size} !== ${expectedCount})`,
    );
  }
  return bySent;
}

export function buildSbcStoryRecordFromAnnotation(
  parsed: ParsedSbcStory,
  annotation: SbcStoryAnnotation,
  order: number,
  coreWordSet: Set<string>,
): { indexItem: StoryIndexItem; detail: StoryDetail } {
  const bySent = indexAnnotationSentences(
    parsed.id,
    annotation,
    parsed.pages.length,
  );
  const wordSet = new Set<string>();
  const sentences: StorySentence[] = parsed.pages.map((p) => {
    const tokens = validateSentenceTokens(parsed.id, p, bySent.get(p.pg));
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
