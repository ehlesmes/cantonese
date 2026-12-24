import { initVersionCheck } from "./version-check.js";

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initVersionCheck();
  });
} else {
  initVersionCheck();
}
