import { test, expect } from "./coverage-fixture.js";
import { packSDPData } from "../src/utils/webrtc.js";
import { serializeState, createEmptyAppState } from "../src/utils/sync.js";
import type { SDPCoordinates } from "../src/types/index.js";

test.describe("Progress Sync E2E Tests", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/cantonese/");
    await page.evaluate(() => {
      localStorage.clear();
    });
  });

  test("opens sync modal and generates an Offer QR code canvas in Show tab", async ({
    page,
  }) => {
    await page.goto("/cantonese/");

    const syncBtn = page.locator("#sync-trigger-btn");
    await expect(syncBtn).toBeVisible();
    await syncBtn.click();

    await expect(page.locator("#sync-modal-overlay")).toHaveClass(/open/);
    await expect(page.locator("#tab-show-btn")).toHaveClass(/active/);
    await expect(
      page.locator("#sync-tab-show-content #sync-qr-canvas"),
    ).toBeVisible();
    await expect(page.locator("#sync-status-text")).toContainText(
      "Waiting for connection",
    );
  });

  test("auto-opens Scan tab and shows Answer QR when loaded with rtc offer param", async ({
    page,
  }) => {
    const mockOffer: SDPCoordinates = {
      t: "o",
      u: "mockufra",
      p: "mockpwdmockpwdmockpwd123",
      f: "a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890",
      c: [["127.0.0.1", 5000]],
    };
    const token = packSDPData(mockOffer);

    await page.goto(`/cantonese/?rtc=${token}`);

    await expect(page.locator("#sync-modal-overlay")).toHaveClass(/open/);
    await expect(page.locator("#tab-scan-btn")).toHaveClass(/active/);
    await expect(page.locator("#answer-qr-section")).toBeVisible();
    await expect(page.locator("#scanner-section")).not.toBeVisible();
    await expect(page.locator("#answer-qr-canvas")).toBeVisible();
    await expect(page.locator("#sync-status-text")).toContainText(
      "Answer generated",
    );
  });

  test("syncs v2 progress via offline copy-paste fallback", async ({
    page,
  }) => {
    const localState = {
      ...createEmptyAppState(1000),
      completedStories: ["00001"],
    };
    const incomingState = {
      ...createEmptyAppState(2000),
      completedStories: ["00001", "00002", "00003"],
      savedWords: ["開心"],
      srs: {
        我: {
          interval: 3,
          ease: 2.5,
          reps: 2,
          lapses: 0,
          due: 20500,
          lastReviewed: 20497,
        },
      },
    };
    const syncCode = await serializeState(incomingState, 2000);

    await page.goto("/cantonese/");
    await page.evaluate((state) => {
      localStorage.setItem("cantonese_hbl_state_v2", JSON.stringify(state));
    }, localState);

    await page.locator("#sync-trigger-btn").click();
    await page.locator("#sync-offline-toggle-btn").click();
    await expect(page.locator("#sync-offline-view")).toBeVisible();

    await page.locator("#sync-import-string").fill(syncCode);
    await page.locator("#sync-import-submit-btn").click();

    const confirmView = page.locator("#sync-confirm-view");
    await expect(confirmView).toBeVisible();
    await expect(page.locator("#sync-modal-overlay")).toHaveAttribute(
      "aria-hidden",
      "false",
    );
    await expect(page.locator("#confirm-stories-local")).toHaveText("1");
    await expect(page.locator("#confirm-stories-merged")).toHaveText("3");
    await expect(page.locator("#confirm-srs-merged")).toHaveText("1");
    await expect(page.locator("#confirm-saved-merged")).toHaveText("1");

    await page.locator("#sync-confirm-no").click();
    await expect(confirmView).not.toBeVisible();
  });

  test("shows validation error on corrupted offline sync string", async ({
    page,
  }) => {
    await page.goto("/cantonese/");
    await page.locator("#sync-trigger-btn").click();
    await page.locator("#sync-offline-toggle-btn").click();

    await page.locator("#sync-import-string").fill("corrupted-payload!");
    await page.locator("#sync-import-submit-btn").click();

    const offlineError = page.locator("#sync-offline-error");
    await expect(offlineError).toBeVisible();
    await expect(offlineError).toContainText("Invalid sync code");
  });

  test("copies progress code to clipboard in offline fallback", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/cantonese/");
    await page.locator("#sync-trigger-btn").click();
    await page.locator("#sync-offline-toggle-btn").click();

    const copyBtn = page.locator("#sync-copy-btn");
    await copyBtn.click();
    await expect(copyBtn).toHaveText("Copied!");

    const clipboardText = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    const exportStringValue = await page
      .locator("#sync-export-string")
      .inputValue();
    expect(clipboardText).toBe(exportStringValue);
    expect(clipboardText.length).toBeGreaterThan(10);
  });
});

export {};
