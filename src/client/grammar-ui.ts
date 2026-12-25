import { createAudioClipPlayer } from "./sys/audio-player.js";
import { getAppState } from "./sys/storage.js";

function initGrammarPage() {
  const errorEl = document.getElementById("grammar-audio-error");
  let activeBtn: HTMLButtonElement | null = null;

  const setActiveButton = (btn: HTMLButtonElement | null) => {
    if (activeBtn) {
      activeBtn.classList.remove("playing");
      activeBtn.setAttribute("aria-pressed", "false");
      activeBtn.textContent = "▶ Play";
    }
    activeBtn = btn;
    if (activeBtn) {
      activeBtn.classList.add("playing");
      activeBtn.setAttribute("aria-pressed", "true");
      activeBtn.textContent = "⏸ Playing";
    }
  };

  const player = createAudioClipPlayer({
    onEnded: () => {
      setActiveButton(null);
    },
    onError: () => {
      setActiveButton(null);
      if (errorEl) {
        errorEl.textContent =
          "Could not play audio clip. Check your connection and try again.";
        errorEl.style.display = "block";
      }
    },
  });

  document.addEventListener("click", (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-audio-url]",
    );
    if (!btn) return;
    const url = btn.dataset.audioUrl;
    if (!url) return;

    if (errorEl) errorEl.style.display = "none";
    if (activeBtn === btn) {
      player.pause();
      setActiveButton(null);
      return;
    }

    const rate = getAppState().settings.playbackRate;
    setActiveButton(btn);
    void player.play(url, rate);
  });

  window.addEventListener("beforeunload", () => player.destroy());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initGrammarPage);
} else {
  initGrammarPage();
}
