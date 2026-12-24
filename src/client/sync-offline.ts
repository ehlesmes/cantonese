import type { AppState } from "../types/index.js";
import { serializeState, deserializeState } from "../utils/sync.js";
import { getAppState } from "./sys/storage.js";

export function initOfflineFallback({
  exportStringInput,
  copyBtn,
  importStringTextarea,
  importSubmitBtn,
  syncOfflineError,
  onImportState,
}: {
  exportStringInput: HTMLInputElement;
  copyBtn: HTMLButtonElement;
  importStringTextarea: HTMLTextAreaElement;
  importSubmitBtn: HTMLButtonElement;
  syncOfflineError: HTMLElement;
  onImportState: (state: AppState) => void;
}) {
  exportStringInput.addEventListener("focus", async () => {
    if (!exportStringInput.value) {
      const localState = getAppState();
      exportStringInput.value = await serializeState(localState);
    }
  });

  copyBtn.addEventListener("click", async () => {
    if (!exportStringInput.value) {
      const localState = getAppState();
      exportStringInput.value = await serializeState(localState);
    }
    exportStringInput.select();
    exportStringInput.setSelectionRange(0, 99999);
    navigator.clipboard
      .writeText(exportStringInput.value)
      .then(() => {
        const originalText = copyBtn.textContent;
        copyBtn.textContent = "Copied!";
        copyBtn.style.backgroundColor = "var(--secondary-color)";
        setTimeout(() => {
          copyBtn.textContent = originalText;
          copyBtn.style.backgroundColor = "";
        }, 2000);
      })
      .catch((err: unknown) => console.error("Failed to copy:", err));
  });

  importSubmitBtn.addEventListener("click", async () => {
    syncOfflineError.style.display = "none";
    const val = importStringTextarea.value.trim();
    if (!val) return;

    const state = await deserializeState(val);
    if (state) {
      onImportState(state);
    } else {
      syncOfflineError.textContent =
        "Invalid sync code. Please check that you copied the complete code string.";
      syncOfflineError.style.display = "block";
    }
  });
}
