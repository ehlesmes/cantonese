# Astro Web App Source (`src/`)

This directory contains the Astro static web application for the graded
Hong Kong Cantonese reader and spaced-repetition vocabulary trainer.

## Directory Structure

```
src/
├── components/       # Shared UI components (SyncModal.astro)
├── data/             # Build-time story index (stories-index.json)
├── layouts/          # BaseLayout.astro (navigation, footer, sync modal)
├── pages/            # Static routes:
│   ├── index.astro       # Today's Focus + Story Library
│   ├── story/[id].astro  # Listening & Reading Studio (229 static pages)
│   ├── vocab.astro       # Daily SM-2 Review + Core 1,000 Word Explorer
│   └── settings.astro    # Session size, reader defaults, backup, credits
├── client/           # Imperative UI controllers & thin system APIs (sys/)
├── styles/           # Warm sepia theme & modal styles
├── types/            # Shared TypeScript domain models
└── utils/            # Pure functional core (100% unit test coverage)
```
