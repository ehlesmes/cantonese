import { describe, expect, it } from "vitest";
import { SYLLABLE_AUDIO_BASE_URL } from "../types/index.js";
import {
  getSyllableAudioUrls,
  parseJyutpingSyllables,
} from "./syllable-audio.js";

describe("utils/syllable-audio", () => {
  it("parses single and multi-syllable Jyutping strings cleanly", () => {
    expect(parseJyutpingSyllables("hou2")).toEqual(["hou2"]);
    expect(parseJyutpingSyllables("Gung1 Jyun2")).toEqual(["gung1", "jyun2"]);
    expect(parseJyutpingSyllables("hai6 m4 hai6")).toEqual([
      "hai6",
      "m4",
      "hai6",
    ]);
    expect(parseJyutpingSyllables("")).toEqual([]);
    expect(parseJyutpingSyllables("...")).toEqual([]);
  });

  it("maps syllables to CDN MP3 URLs with default and custom base URLs", () => {
    expect(getSyllableAudioUrls("gung1 jyun2")).toEqual([
      `${SYLLABLE_AUDIO_BASE_URL}/gung1.mp3`,
      `${SYLLABLE_AUDIO_BASE_URL}/jyun2.mp3`,
    ]);
    expect(getSyllableAudioUrls("hai2", "https://cdn.example/syl")).toEqual([
      "https://cdn.example/syl/hai2.mp3",
    ]);
    expect(getSyllableAudioUrls("")).toEqual([]);
  });
});
