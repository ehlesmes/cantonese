# 廣東話 Cantonese Stories & Vocabulary

A static, free-to-host Hong Kong Cantonese learning web app built on
linguist-vetted graded stories and native human narration.

## Curriculum & Learning Loop

- **229 Graded Stories (Levels 1–7)**: Imported from
  [Ham Baang Laang (冚唪唥粵文)](https://hambaanglaang.hk) via the cleaned
  [ChinVocab HBL package](https://chinvocab.com/hbl), ordered in greedy _i+1_
  sequence so each story introduces the fewest unseen words.
- **Native Hong Kong Human Audio**: 6,727 volume-normalized per-sentence MP3
  recordings served from the companion static repository
  [`ehlesmes/cantonese-audio`](https://github.com/ehlesmes/cantonese-audio) on
  GitHub Pages (`$0` hosting).
- **Story-Unlocked Core Top-1,000 SRS**: Completing a story unlocks its unseen
  Core Top-1,000 spoken Cantonese words into a calm, capped SM-2 spaced
  repetition queue (default **25 cards/session**, configurable 5–100, with a
  "Keep Going (+15)" option).
- **Listening-First Scaffolding**: Toggle **Blind Listen Mode**, **Jyutping**
  ruby annotations, **English** translations, **Standard Written Chinese**
  (when available), playback speed (`0.75×`, `1×`, `1.25×`), and single-line
  looping.
- **Offline-First & Device Sync**: Progress is saved in `localStorage` with
  JSON backup export/import and peer-to-peer QR/WebRTC or offline-code sync.

## Architecture (Functional Core, Imperative Shell)

- `src/utils/` & `scripts/lib/`: Pure, deterministic logic with **100% unit
  test coverage** (`srs.ts`, `readiness.ts`, `audio-sequence.ts`,
  `vocab-filter.ts`, `state-modifiers.ts`, `sync.ts`, `webrtc.ts`,
  `hbl-transform.ts`, `hbl-vocab.ts`).
- `src/client/sys/`: Thin side-effect wrappers (`storage.ts`,
  `audio-player.ts`, `dom.ts`, `qr-scanner.ts`) with **100% mocked test
  coverage**.
- `src/pages/` & `src/client/`: Thin Astro static pages and client UI
  controllers (`index.astro`, `story/[id].astro`, `vocab.astro`,
  `settings.astro`).

## Development Commands

```bash
npm ci
npm run dev                  # Start local Astro dev server
npm run test -- --coverage   # Run Vitest unit suite (100% coverage required)
npm run typecheck            # Run tsc --noEmit && astro check (0 hints)
npm run lint                 # Run ESLint
npm run build                # Typecheck + version + portability + static build
npm run test:e2e             # Run Playwright end-to-end tests
npm run deploy               # Build and publish dist/ to gh-pages
```

To refresh the generated story and vocabulary JSON from ChinVocab:

```bash
npm run import:hbl
```

## Licensing & Attribution

Story texts, glosses, and native audio recordings are licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by
[Ham Baang Laang (冚唪唥粵文)](https://hambaanglaang.hk) and
[ChinVocab](https://chinvocab.com/hbl). Every story page displays its
per-story creator attribution and link to the original HBL publication.
