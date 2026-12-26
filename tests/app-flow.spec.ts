import { test, expect } from "./coverage-fixture.js";

test.describe("Core Learning Flow E2E Tests", () => {
  test.beforeEach(async ({ page }) => {
    // Intercept external audio requests so E2E tests are fast and offline-safe
    await page.route("https://ehlesmes.github.io/cantonese-audio/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "audio/mpeg",
        body: Buffer.alloc(0),
      }),
    );

    await page.goto("/cantonese/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
    });
  });

  test("filters stories on Home, reads and completes Story #1, and reviews unlocked vocab", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/cantonese/");

    // Today's Focus renders first recommended story
    await expect(page.locator("#today-story-body")).toContainText("Level 1");
    await expect(page.locator("#story-library-grid .story-card")).toHaveCount(
      269,
    );

    // Level filter works (22 HBL + 15 Storybooks Canada = 37)
    await page.locator('#level-filter-row button[data-level="1"]').click();
    await expect(page.locator("#story-library-grid .story-card")).toHaveCount(
      37,
    );

    // Navigate to Today's Story
    await page.locator("#today-story-actions a").click();
    await expect(page).toHaveURL(/\/cantonese\/story\/[\w-]+\//);

    // Wait for client script hydration on static story page
    const reader = page.locator("#story-reader");
    await expect(reader).toHaveAttribute("data-ready", "true");

    // Scaffolding toggles update reader classes and persist
    await page.locator("#toggle-blind-btn").click();
    await expect(reader).toHaveClass(/blind-listen/);
    const firstCard = page.locator(".sentence-card").first();
    await firstCard.locator(".sentence-play-btn").click();
    await expect(firstCard).not.toHaveClass(/peeked/);
    await firstCard.locator(".sentence-body").click();
    await expect(firstCard).toHaveClass(/peeked/);
    await page.locator("#toggle-blind-btn").click();
    await expect(reader).not.toHaveClass(/blind-listen/);

    await page.locator("#toggle-jyutping-btn").click();
    await expect(reader).toHaveClass(/hide-jyutping/);
    await page.locator("#toggle-jyutping-btn").click();

    // Tap a Cantonese word to open word inspector popover, copy it, and save it
    const firstWord = page.locator(".word-token").first();
    await expect(firstWord).toBeVisible();
    const expectedWord = await firstWord.getAttribute("data-word-id");
    await firstWord.click();
    const popover = page.locator("#word-popover");
    await expect(popover).toHaveClass(/open/);
    await page.locator("#popover-copy-btn").click();
    await expect(page.locator("#popover-copy-btn")).toHaveText("✓ Copied");
    const copiedText = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    expect(copiedText).toBe(expectedWord);
    await page.locator("#popover-save-btn").click();
    await expect(page.locator("#popover-save-btn")).toContainText("Saved");
    await page.locator("#popover-close-btn").click();
    await expect(popover).not.toHaveClass(/open/);

    // Complete story to unlock its Core Top-1,000 vocabulary
    const completeBtn = page.locator("#complete-story-btn");
    await completeBtn.click();
    await expect(page.locator("#story-done-badge")).toBeVisible();

    // Go to Vocabulary & SRS page and review a card
    await page.locator("#post-complete-vocab-link").click();
    await expect(page).toHaveURL(/\/cantonese\/vocab\//);
    await expect(page.locator("#review-stage")).toBeVisible();
    await expect(page.locator("#review-word-zh")).not.toBeEmpty();
    await expect(page.locator("#review-jp")).toBeVisible();
    await expect(page.locator("#review-jp")).not.toBeEmpty();

    // Reveal answer and grade "Good"
    await page.locator("#review-reveal-btn").click();
    await expect(page.locator("#review-answer-panel")).toBeVisible();
    await page.locator('button[data-rating="good"]').click();

    // Verify Word Explorer tab works and renders Core Top 1,000 list
    await page.locator("#tab-explorer-btn").click();
    await expect(page.locator("#panel-explorer")).toBeVisible();
    await expect(
      page.locator("#explorer-list .vocab-row").first(),
    ).toBeVisible();

    // Verify state persisted to localStorage
    const savedState = await page.evaluate(() => {
      const raw = localStorage.getItem("cantonese_hbl_state_v2");
      return raw
        ? (JSON.parse(raw) as {
            completedStories: string[];
            srs: Record<string, unknown>;
          })
        : null;
    });
    expect(savedState).not.toBeNull();
    expect(savedState?.completedStories.length).toBe(1);
    expect(Object.keys(savedState?.srs ?? {}).length).toBe(1);
  });

  test("saving a word in Word Explorer refreshes Daily Review when switching back", async ({
    page,
  }) => {
    await page.goto("/cantonese/vocab/");
    await expect(page.locator("#review-empty")).toBeVisible();

    await page.locator("#tab-explorer-btn").click();
    const firstRow = page.locator("#explorer-list .vocab-row").first();
    await expect(firstRow).toBeVisible();
    await firstRow.getByRole("button", { name: "+ Save" }).click();

    await page.locator("#tab-review-btn").click();
    await expect(page.locator("#review-stage")).toBeVisible();
    await expect(page.locator("#review-progress-label")).toContainText(
      "Card 1 of 1",
    );
  });

  test("persists daily session size and reader settings on Settings page", async ({
    page,
  }) => {
    await page.goto("/cantonese/settings/");

    await page.locator('[data-preset-size="40"]').click();
    await expect(page.locator("#setting-session-size")).toHaveValue("40");
    await page.locator("#setting-unlock-all").check();
    await page.locator('[data-speed="0.75"]').click();

    await page.reload();
    await expect(page.locator("#setting-session-size")).toHaveValue("40");
    await expect(page.locator("#setting-unlock-all")).toBeChecked();
    await expect(page.locator('[data-speed="0.75"]')).toHaveClass(/active/);

    // With unlockAllVocab enabled, Vocab review queue immediately has 40 cards
    await page.goto("/cantonese/vocab/");
    await expect(page.locator("#review-progress-label")).toContainText(
      "Card 1 of 40",
    );
  });

  test("navigates Grammar Reference, story grammar card, popover grammar link, and unlock list expand toggle", async ({
    page,
  }) => {
    await page.goto("/cantonese/");
    await page.locator('.site-nav a[href="/cantonese/grammar/"]').click();
    await expect(page).toHaveURL(/\/cantonese\/grammar\/$/);
    await expect(page.locator(".grammar-card")).toHaveCount(20);

    // Open a concept reference page and check native examples + external links
    await page.locator('a[href="/cantonese/grammar/location-hai/"]').click();
    await expect(page).toHaveURL(/\/cantonese\/grammar\/location-hai\/$/);
    const examples = page.locator(".grammar-example-card");
    await expect(examples.first()).toBeVisible();
    await expect(
      examples.first().locator("button[data-audio-url]"),
    ).toHaveAttribute(
      "data-audio-url",
      /https:\/\/ehlesmes\.github\.io\/cantonese-audio\/stories\/\d+\/\d+\.mp3/,
    );
    await expect(
      page.locator('a[href^="https://opencantonese.org/"]').first(),
    ).toBeVisible();
    await expect(
      page.locator('a[href^="https://en.wikipedia.org/"]').first(),
    ).toBeVisible();

    // Open Story #1 and verify collapsible grammar card, popover link, and unlock list expand toggle
    await page.goto("/cantonese/story/00262/");
    const reader = page.locator("#story-reader");
    await expect(reader).toHaveAttribute("data-ready", "true");

    const grammarCard = page.locator("#story-grammar-card");
    await expect(grammarCard).toBeVisible();
    await grammarCard.locator("summary").click();
    await expect(grammarCard).toHaveAttribute("open", "");
    await expect(
      grammarCard.locator('a[href="/cantonese/grammar/location-hai/"]').first(),
    ).toBeVisible();

    // Tapping grammar token 喺 shows direct Grammar guide link in popover
    await page.locator('.word-token[data-word-id="喺"]').first().click();
    const grammarLink = page.locator("#popover-grammar-link");
    await expect(grammarLink).toBeVisible();
    await expect(grammarLink).toHaveAttribute(
      "href",
      "/cantonese/grammar/location-hai/",
    );
    await page.locator("#popover-close-btn").click();

    // Unlock Vocabulary list exposes clear count cue and Expand all toggle
    await expect(page.locator("#unlock-list-meta")).toContainText(
      "scroll or expand to see all",
    );
    const expandBtn = page.locator("#unlock-expand-btn");
    await expect(expandBtn).toBeVisible();
    await expandBtn.click();
    await expect(page.locator("#unlock-words-container")).toHaveClass(
      /expanded/,
    );
    await expect(expandBtn).toHaveText("Collapse list");
  });

  test("links polysemous grammar tokens by context, keeps suffix links past 6 matches, and handles missing clipboard/responsive overflow", async ({
    page,
  }) => {
    // 1. Mid-sentence demonstrative 呢 ("this") links to demonstratives, not sfp-aa-ne-wo
    await page.goto("/cantonese/story/00277/");
    await expect(page.locator("#story-reader")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await page.locator('.word-token[data-word-id="呢"]').first().click();
    await expect(page.locator("#popover-grammar-link")).toHaveAttribute(
      "href",
      "/cantonese/grammar/demonstratives/",
    );
    await page.locator("#popover-close-btn").click();

    // 2. Suffix-matched token 好返 on Story #21 keeps its popover grammar link (no .slice(0, 6) drop)
    await page.goto("/cantonese/story/00259/");
    await expect(page.locator("#story-reader")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await page.locator('.word-token[data-word-id="好返"]').first().click();
    await expect(page.locator("#popover-grammar-link")).toBeVisible();
    await expect(page.locator("#popover-grammar-link")).toHaveAttribute(
      "href",
      "/cantonese/grammar/modals-and-resultatives/",
    );
    await page.locator("#popover-close-btn").click();

    // 3. Missing navigator.clipboard shows graceful feedback without uncaught page errors
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: undefined,
        configurable: true,
      });
    });
    await page.goto("/cantonese/story/00262/");
    await expect(page.locator("#story-reader")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await page.locator(".word-token").first().click();
    await page.locator("#popover-copy-btn").click();
    await expect(page.locator("#popover-copy-btn")).toHaveText(
      "Copy unavailable",
    );
    expect(pageErrors).toEqual([]);
    await page.locator("#popover-close-btn").click();

    // 4. Unlock list measures actual DOM overflow (mobile vs desktop with 6 words)
    await page.evaluate(() => {
      const raw = JSON.parse(
        document.getElementById("story-meta")?.textContent ?? "{}",
      ) as { top1000Ids: string[] };
      const skipped = raw.top1000Ids.slice(6);
      localStorage.setItem(
        "cantonese_hbl_state_v2",
        JSON.stringify({
          version: 2,
          completedStories: [],
          savedWords: [],
          skippedWords: skipped,
          srs: {},
          settings: {
            dailySessionSize: 25,
            showJyutping: true,
            showEnglish: true,
            showSwc: false,
            blindListen: false,
            playbackRate: 1,
            unlockAllVocab: false,
          },
        }),
      );
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.reload();
    await expect(page.locator("#story-reader")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await expect(page.locator("#unlock-expand-btn")).toBeHidden();
    await expect(page.locator("#unlock-list-wrap")).not.toHaveClass(
      /has-overflow/,
    );

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator("#unlock-expand-btn")).toBeVisible();
    await expect(page.locator("#unlock-list-wrap")).toHaveClass(/has-overflow/);
  });

  test("vocab review uses recorded syllable MP3s with no auto-play, and Storybooks Canada stories work end-to-end", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      const urls: string[] = [];
      (window as unknown as { __playedUrls: string[] }).__playedUrls = urls;
      HTMLMediaElement.prototype.play = function () {
        urls.push(this.src);
        return Promise.resolve();
      };
    });

    // 1. Filter library to Storybooks Canada (40 stories) and open one
    await page.goto("/cantonese/");
    await page.locator("#filter-source-select").selectOption("sbc");
    await expect(page.locator("#story-library-grid .story-card")).toHaveCount(
      40,
    );
    await page.locator("#story-library-grid .story-card").first().click();
    await expect(page).toHaveURL(/\/cantonese\/story\/sbc-\d{4}\//);
    await expect(page.locator("#story-reader")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await expect(page.locator(".story-attrib-card")).toContainText(
      "Storybooks Canada",
    );
    await expect(page.locator(".word-token").first()).toBeVisible();
    await expect(page.locator(".word-token .ruby-unit").first()).toBeVisible();
    await expect(page.locator(".token-cluster").first()).toBeVisible();

    // Verify no Jyutping label overflows its parent word highlight box
    const overflowCount = await page.evaluate(() => {
      let bad = 0;
      document.querySelectorAll(".word-token").forEach((btn) => {
        const b = btn.getBoundingClientRect();
        btn.querySelectorAll(".ruby-rt").forEach((rt) => {
          const r = rt.getBoundingClientRect();
          if (r.left < b.left - 0.5 || r.right > b.right + 0.5) bad++;
        });
      });
      return bad;
    });
    expect(overflowCount).toBe(0);

    // Toggling Jyutping off hides .ruby-rt labels cleanly
    await page.locator("#toggle-jyutping-btn").click();
    await expect(page.locator(".word-token .ruby-rt").first()).toBeHidden();
    await page.locator("#toggle-jyutping-btn").click();
    await expect(page.locator(".word-token .ruby-rt").first()).toBeVisible();

    // 2. Vocab review: unlock all so multiple cards are ready immediately
    await page.goto("/cantonese/settings/");
    await page.locator("#setting-unlock-all").check();
    await page.goto("/cantonese/vocab/");

    await expect(page.locator("#review-stage")).toBeVisible();
    await expect(page.locator("#review-play-audio-btn")).toContainText(
      "Pronounce Word",
    );
    await expect(page.locator("#review-play-example-btn")).toBeHidden();

    const getPlayed = () =>
      page.evaluate(
        () => (window as unknown as { __playedUrls: string[] }).__playedUrls,
      );

    // Opening review must NOT auto-play anything
    expect(await getPlayed()).toEqual([]);

    // Clicking "Pronounce Word" plays recorded syllable MP3, NOT a story sentence MP3
    await page.locator("#review-play-audio-btn").click();
    const afterWordClick = await getPlayed();
    expect(afterWordClick).toHaveLength(1);
    expect(afterWordClick[0]).toMatch(
      /^https:\/\/ehlesmes\.github\.io\/cantonese-audio\/syllables\/[a-z]+[1-6]\.mp3$/,
    );

    // Toggling Jyutping off hides it on the front, shows it upon reveal, and keeps it hidden on card 2's front
    await expect(page.locator("#review-jp")).toBeVisible();
    await page.locator("#review-toggle-jp-btn").click();
    await expect(page.locator("#review-toggle-jp-btn")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.locator("#review-jp")).toBeHidden();

    // Reveal answer -> Jyutping + optional Play Sentence button become visible, still no auto-play
    await page.locator("#review-reveal-btn").click();
    await expect(page.locator("#review-jp")).toBeVisible();
    await expect(page.locator("#review-play-example-btn")).toBeVisible();
    expect(await getPlayed()).toHaveLength(1);

    // Explicit click on Play Sentence plays the full story sentence MP3
    await page.locator("#review-play-example-btn").click();
    const afterSentenceClick = await getPlayed();
    expect(afterSentenceClick).toHaveLength(2);
    expect(afterSentenceClick[1]).toMatch(
      /^https:\/\/ehlesmes\.github\.io\/cantonese-audio\/stories\/[\w-]+\/\d+\.mp3$/,
    );

    // Grading "Good" advances to card 2, keeps front Jyutping hidden, and must NOT auto-play anything
    await page.locator('button[data-rating="good"]').click();
    await expect(page.locator("#review-progress-label")).toContainText(
      "Card 2 of",
    );
    await expect(page.locator("#review-jp")).toBeHidden();
    expect(await getPlayed()).toHaveLength(2);

    // Clicking speaker icon in Word Explorer plays recorded syllable MP3
    await page.locator("#tab-explorer-btn").click();
    const firstRow = page.locator("#explorer-list .vocab-row").first();
    const explorerWord = (
      (await firstRow.getAttribute("data-word-id")) ?? ""
    ).trim();
    await firstRow
      .getByRole("button", { name: `Pronounce ${explorerWord}` })
      .click();
    const finalPlayed = await getPlayed();
    expect(finalPlayed).toHaveLength(3);
    expect(finalPlayed[2]).toMatch(
      /^https:\/\/ehlesmes\.github\.io\/cantonese-audio\/syllables\/[a-z]+[1-6]\.mp3$/,
    );
    expect(pageErrors).toEqual([]);
  });
});

export {};
