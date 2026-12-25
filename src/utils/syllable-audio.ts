import { SYLLABLE_AUDIO_BASE_URL } from "../types/index.js";

const JYUTPING_SYLLABLE_RE = /[a-z]+[1-6]/g;

/**
 * Extracts normalized lowercase Jyutping syllables (initial+final+tone) from a
 * word's Jyutping string in speaking order.
 */
export function parseJyutpingSyllables(jp: string): string[] {
  const matches = jp.toLowerCase().match(JYUTPING_SYLLABLE_RE);
  return matches ?? [];
}

/**
 * Maps a Cantonese word's Jyutping string to the sequence of recorded syllable
 * MP3 URLs hosted in the audio repository.
 */
export function getSyllableAudioUrls(
  jp: string,
  baseUrl: string = SYLLABLE_AUDIO_BASE_URL,
): string[] {
  return parseJyutpingSyllables(jp).map((syl) => `${baseUrl}/${syl}.mp3`);
}
