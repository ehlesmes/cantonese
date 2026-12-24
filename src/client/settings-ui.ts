import type { AppState, UserSettings } from "../types/index.js";
import { updateUserSettings } from "../utils/state-modifiers.js";
import { mergeStates, sanitizeSettings } from "../utils/sync.js";
import { getButtonElement, getEl, getInputElement } from "./sys/dom.js";
import {
  clearAppState,
  exportAppStateJson,
  getAppState,
  parseImportedAppStateJson,
  saveAppState,
} from "./sys/storage.js";

function showStatus(el: HTMLElement, text: string, isError = false) {
  el.textContent = text;
  el.style.color = isError ? "var(--danger-color)" : "var(--secondary-color)";
}

function syncFormFromState(state: AppState) {
  const { settings } = state;
  getInputElement("setting-session-size").value = String(
    settings.dailySessionSize,
  );
  getInputElement("setting-unlock-all").checked = settings.unlockAllVocab;
  getInputElement("setting-show-jyutping").checked = settings.showJyutping;
  getInputElement("setting-show-english").checked = settings.showEnglish;
  getInputElement("setting-blind-listen").checked = settings.blindListen;
  getInputElement("setting-show-swc").checked = settings.showSwc;

  document
    .querySelectorAll<HTMLButtonElement>("[data-preset-size]")
    .forEach((btn) => {
      const val = Number(btn.dataset.presetSize);
      btn.classList.toggle("active", val === settings.dailySessionSize);
    });

  document
    .querySelectorAll<HTMLButtonElement>("[data-speed]")
    .forEach((btn) => {
      const val = Number(btn.dataset.speed);
      btn.classList.toggle("active", val === settings.playbackRate);
    });
}

function bindSettingInputs(onPatch: (patch: Partial<UserSettings>) => void) {
  const sessionInput = getInputElement("setting-session-size");
  sessionInput.addEventListener("change", () => {
    const clean = sanitizeSettings({ dailySessionSize: sessionInput.value });
    onPatch({ dailySessionSize: clean.dailySessionSize });
  });

  document
    .querySelectorAll<HTMLButtonElement>("[data-preset-size]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const size = Number(btn.dataset.presetSize);
        if (Number.isFinite(size)) onPatch({ dailySessionSize: size });
      });
    });

  const checkboxBindings: Array<[string, keyof UserSettings]> = [
    ["setting-unlock-all", "unlockAllVocab"],
    ["setting-show-jyutping", "showJyutping"],
    ["setting-show-english", "showEnglish"],
    ["setting-blind-listen", "blindListen"],
    ["setting-show-swc", "showSwc"],
  ];

  for (const [id, key] of checkboxBindings) {
    const input = getInputElement(id);
    input.addEventListener("change", () => {
      onPatch({ [key]: input.checked } as Partial<UserSettings>);
    });
  }

  getEl("setting-speed-row").addEventListener("click", (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-speed]",
    );
    if (!btn) return;
    const rate = Number(btn.dataset.speed);
    if (rate === 0.75 || rate === 1 || rate === 1.25) {
      onPatch({ playbackRate: rate });
    }
  });
}

function bindBackupControls(onStateReplaced: (next: AppState) => void) {
  const statusEl = getEl("backup-status-msg");
  const exportBtn = getButtonElement("export-json-btn");
  const importInput = getInputElement("import-json-input");
  const resetBtn = getButtonElement("reset-progress-btn");

  exportBtn.addEventListener("click", () => {
    const json = exportAppStateJson(getAppState());
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `cantonese-progress-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showStatus(statusEl, "Backup JSON downloaded.");
  });

  importInput.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedAppStateJson(text);
    importInput.value = "";
    if (!parsed) {
      showStatus(statusEl, "Invalid backup JSON file.", true);
      return;
    }
    const merged = mergeStates(getAppState(), parsed);
    if (saveAppState(merged)) {
      onStateReplaced(merged);
      showStatus(
        statusEl,
        `Backup merged! (${merged.completedStories.length} stories, ${Object.keys(merged.srs).length} SRS cards)`,
      );
    } else {
      showStatus(statusEl, "Failed to save imported progress.", true);
    }
  });

  let armedReset = false;
  resetBtn.addEventListener("click", () => {
    if (!armedReset) {
      armedReset = true;
      resetBtn.textContent = "Click again to confirm reset";
      showStatus(
        statusEl,
        "Click the red button again to permanently erase local progress.",
        true,
      );
      setTimeout(() => {
        armedReset = false;
        resetBtn.textContent = "Reset All Progress";
      }, 5000);
      return;
    }
    clearAppState();
    armedReset = false;
    resetBtn.textContent = "Reset All Progress";
    const fresh = getAppState();
    onStateReplaced(fresh);
    showStatus(statusEl, "All local progress has been reset.");
  });
}

function initSettingsPage() {
  let state = getAppState();
  const savedMsg = getEl("settings-saved-msg");
  syncFormFromState(state);

  bindSettingInputs((patch) => {
    state = updateUserSettings(state, patch);
    saveAppState(state);
    syncFormFromState(state);
    showStatus(savedMsg, "Settings saved.");
  });

  bindBackupControls((next) => {
    state = next;
    syncFormFromState(state);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSettingsPage);
} else {
  initSettingsPage();
}
