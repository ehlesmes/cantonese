import { describe, it, expect } from "vitest";
import {
  createAudioSequence,
  normalizePlaybackRate,
  onSentenceEnded,
  playSentenceAt,
  setSequencePlaybackRate,
  stepSentence,
  toggleLoopSentence,
  togglePlayPause,
} from "./audio-sequence.js";

describe("audio-sequence state machine", () => {
  it("normalizes playback rates to allowed speeds", () => {
    expect(normalizePlaybackRate(0.5)).toBe(0.75);
    expect(normalizePlaybackRate(0.95)).toBe(1);
    expect(normalizePlaybackRate(1.4)).toBe(1.25);
  });

  it("handles empty sequences safely", () => {
    const empty = createAudioSequence(-2);
    expect(empty.totalSentences).toBe(0);
    expect(playSentenceAt(empty, 2)).toEqual(empty);
    expect(togglePlayPause(empty)).toEqual(empty);
    expect(stepSentence(empty, 1)).toEqual(empty);
    expect(onSentenceEnded(empty)).toEqual(empty);
  });

  it("advances, loops, steps, and stops cleanly", () => {
    let s = createAudioSequence(3, 1);
    s = togglePlayPause(s);
    expect(s.isPlaying).toBe(true);

    s = onSentenceEnded(s);
    expect(s.currentIndex).toBe(1);
    expect(s.isPlaying).toBe(true);

    s = toggleLoopSentence(s);
    s = onSentenceEnded(s);
    expect(s.currentIndex).toBe(1);
    expect(s.isPlaying).toBe(true);

    s = toggleLoopSentence(s);
    s = playSentenceAt(s, 99);
    expect(s.currentIndex).toBe(2);

    s = onSentenceEnded(s);
    expect(s.currentIndex).toBe(2);
    expect(s.isPlaying).toBe(false);

    // Ended while paused stays paused
    expect(onSentenceEnded(s).isPlaying).toBe(false);

    s = stepSentence(s, -1);
    expect(s.currentIndex).toBe(1);

    s = setSequencePlaybackRate(s, 0.75);
    expect(s.playbackRate).toBe(0.75);
  });
});
