import QRCode from "qrcode";
import type { AppState, SDPCoordinates } from "../types/index.js";
import {
  mergeStates,
  serializeState,
  deserializeState,
  extractRTCToken,
  calculateMergeMetrics,
} from "../utils/sync.js";
import { getAppState, saveAppState } from "./sys/storage.js";
import { unpackSDPData } from "../utils/webrtc.js";
import {
  startWebRTC,
  cleanupWebRTC,
  acceptAnswer,
  localRole,
} from "./webrtc-sync.js";
import { startScanner, stopScanner } from "./sys/qr-scanner.js";
import { initOfflineFallback } from "./sync-offline.js";
import {
  getEl,
  getInputElement,
  getTextAreaElement,
  getCanvasElement,
  getVideoElement,
  getButtonElement,
} from "./sys/dom.js";

class SyncUIController {
  private overlay = getEl("sync-modal-overlay");
  private closeBtn = getEl("sync-modal-close");
  private tabShowBtn = getEl("tab-show-btn");
  private tabScanBtn = getEl("tab-scan-btn");
  private tabShowContent = getEl("sync-tab-show-content");
  private tabScanContent = getEl("sync-tab-scan-content");
  private syncStatusText = getEl("sync-status-text");
  private syncQrWrapper = getEl("sync-qr-wrapper");
  private qrCanvas = getCanvasElement("sync-qr-canvas");
  private qrLoadingText = getEl("qr-loading-text");
  private syncResetBtn = getEl("sync-reset-btn");
  private scannerSection = getEl("scanner-section");
  private videoWrapper = getEl("scanner-preview-wrapper");
  private video = getVideoElement("sync-video");
  private hiddenCanvas = getCanvasElement("sync-hidden-canvas");
  private scannerStatus = getEl("scanner-status");
  private scanInstructions = getEl("scan-instructions");
  private answerQrSection = getEl("answer-qr-section");
  private answerQrCanvas = getCanvasElement("answer-qr-canvas");
  private answerQrLoadingText = getEl("answer-qr-loading-text");
  private syncOfflineToggleBtn = getEl("sync-offline-toggle-btn");
  private syncOfflineView = getEl("sync-offline-view");
  private syncOfflineCloseBtn = getEl("sync-offline-close-btn");
  private exportStringInput = getInputElement("sync-export-string");
  private copyBtn = getButtonElement("sync-copy-btn");
  private importStringTextarea = getTextAreaElement("sync-import-string");
  private importSubmitBtn = getButtonElement("sync-import-submit-btn");
  private syncOfflineError = getEl("sync-offline-error");
  private confirmView = getEl("sync-confirm-view");
  private confirmStoriesLocal = getEl("confirm-stories-local");
  private confirmStoriesMerged = getEl("confirm-stories-merged");
  private confirmSrsLocal = getEl("confirm-srs-local");
  private confirmSrsMerged = getEl("confirm-srs-merged");
  private confirmSavedLocal = getEl("confirm-saved-local");
  private confirmSavedMerged = getEl("confirm-saved-merged");
  private confirmYesBtn = getEl("sync-confirm-yes");
  private confirmNoBtn = getEl("sync-confirm-no");
  private confirmStatusText = getEl("confirm-status-text");

  private currentImportState: AppState | null = null;

  public init() {
    this.setupModalNavigation();
    this.setupManualSync();
    this.setupConfirmScreen();
    this.checkForImportQuery();
  }

  private setupModalNavigation() {
    window.addEventListener("click", (e) => {
      if (e.target instanceof Element) {
        const triggerBtn = e.target.closest(
          "#sync-trigger-btn, [data-open-sync]",
        );
        if (triggerBtn) {
          e.preventDefault();
          this.openModal();
        }
      }
    });

    this.closeBtn.addEventListener("click", () => this.closeModal());
    this.overlay.addEventListener("click", (e) => {
      if (e.target === this.overlay) this.closeModal();
    });
    this.tabShowBtn.addEventListener("click", () => this.switchTab("show"));
    this.tabScanBtn.addEventListener("click", () => this.switchTab("scan"));
  }

  private openModal() {
    this.overlay.classList.add("open");
    this.overlay.setAttribute("aria-hidden", "false");
    this.resetSync();
    void this.startWebRTCSync(true);
  }

  private closeModal() {
    this.overlay.classList.remove("open");
    this.overlay.setAttribute("aria-hidden", "true");
    stopScanner(this.video, this.videoWrapper);
    this.hideConfirmView();
    cleanupWebRTC();
  }

  private updateStatus(text: string, isError = false) {
    this.syncStatusText.textContent = text;
    this.syncStatusText.style.color = isError
      ? "#c0392b"
      : "var(--accent-color)";
  }

  private switchTab(tab: "show" | "scan") {
    const isShow = tab === "show";
    this.tabShowBtn.classList.toggle("active", isShow);
    this.tabShowBtn.setAttribute("aria-selected", String(isShow));
    this.tabScanBtn.classList.toggle("active", !isShow);
    this.tabScanBtn.setAttribute("aria-selected", String(!isShow));
    this.tabShowContent.style.display = isShow ? "flex" : "none";
    this.tabScanContent.style.display = isShow ? "none" : "flex";

    if (isShow) {
      stopScanner(this.video, this.videoWrapper);
    } else if (this.answerQrSection.style.display !== "flex") {
      startScanner(
        this.video,
        this.videoWrapper,
        this.hiddenCanvas,
        (status: string) => {
          this.scannerStatus.textContent = status;
        },
        (code) => {
          void this.handleScannedCode(code);
        },
      );
    }
  }

  private setupManualSync() {
    this.syncOfflineToggleBtn.addEventListener("click", async () => {
      getEl("sync-main-view").style.display = "none";
      this.syncOfflineView.style.display = "flex";
      stopScanner(this.video, this.videoWrapper);
      this.exportStringInput.value = await serializeState(getAppState());
    });

    this.syncOfflineCloseBtn.addEventListener("click", () => {
      this.syncOfflineView.style.display = "none";
      getEl("sync-main-view").style.display = "flex";
      this.resetSync();
    });

    initOfflineFallback({
      exportStringInput: this.exportStringInput,
      copyBtn: this.copyBtn,
      importStringTextarea: this.importStringTextarea,
      importSubmitBtn: this.importSubmitBtn,
      syncOfflineError: this.syncOfflineError,
      onImportState: (state: AppState) => this.showConfirmView(state),
    });

    this.syncResetBtn.addEventListener("click", () => {
      this.resetSync();
      void this.startWebRTCSync(true);
    });
  }

  private resetSync() {
    cleanupWebRTC();
    this.updateStatus("Preparing WebRTC connection...");
    this.syncQrWrapper.style.display = "none";
    this.syncResetBtn.style.display = "none";
    this.scannerSection.style.display = "flex";
    this.answerQrSection.style.display = "none";
    this.scanInstructions.style.display = "block";
    this.syncOfflineError.style.display = "none";
    stopScanner(this.video, this.videoWrapper);
    this.switchTab("show");
  }

  private renderQrCanvas(
    canvas: HTMLCanvasElement,
    loadingEl: HTMLElement,
    payload: string,
    readyStatus: string,
  ) {
    canvas.style.display = "none";
    loadingEl.style.display = "block";
    QRCode.toCanvas(
      canvas,
      payload,
      { width: 200, margin: 1, errorCorrectionLevel: "L" },
      (err) => {
        if (err) {
          loadingEl.textContent = "Failed to generate QR";
        } else {
          loadingEl.style.display = "none";
          canvas.style.display = "block";
          this.updateStatus(readyStatus);
        }
      },
    );
  }

  private getWebrtcCallbacks() {
    return {
      onStatusUpdate: (text: string, err?: boolean) =>
        this.updateStatus(text, err),
      onQRReady: (url: string) => {
        this.syncQrWrapper.style.display = "flex";
        this.qrLoadingText.textContent = "Generating QR code...";
        this.renderQrCanvas(
          this.qrCanvas,
          this.qrLoadingText,
          url,
          "Waiting for connection...",
        );
        this.syncResetBtn.style.display = "block";
      },
      onAnswerReady: (token: string) => {
        this.answerQrLoadingText.textContent = "Generating Answer QR...";
        this.syncResetBtn.style.display = "block";
        this.renderQrCanvas(
          this.answerQrCanvas,
          this.answerQrLoadingText,
          token,
          "Answer generated. Scan it on your other device.",
        );
      },
      onSyncDataReceived: (state: AppState) => {
        this.closeModal();
        this.showConfirmView(state);
      },
    };
  }

  private async startWebRTCSync(
    isInitiator: boolean,
    remoteOfferData: SDPCoordinates | null = null,
  ) {
    await startWebRTC(isInitiator, remoteOfferData, this.getWebrtcCallbacks());
  }

  private async handleScannedCode(tokenRaw: string) {
    try {
      const token = extractRTCToken(tokenRaw);
      const data = unpackSDPData(token);
      if (data && data.u && data.p && data.f) {
        if (data.t === "o") {
          stopScanner(this.video, this.videoWrapper);
          this.scannerSection.style.display = "none";
          this.answerQrSection.style.display = "flex";
          this.scanInstructions.style.display = "none";
          await this.startWebRTCSync(false, data);
        } else if (data.t === "a" && localRole === "initiator") {
          stopScanner(this.video, this.videoWrapper);
          await acceptAnswer(data, this.getWebrtcCallbacks());
        }
      } else {
        this.scannerStatus.textContent =
          "Invalid sync code format. Keep scanning...";
      }
    } catch (err) {
      console.error("Scan decode error:", err);
      this.scannerStatus.textContent = "Scan decode error. Keep scanning...";
    }
  }

  private showConfirmView(importedState: AppState) {
    this.currentImportState = importedState;
    this.confirmStatusText.style.display = "none";
    const metrics = calculateMergeMetrics(getAppState(), importedState);

    this.confirmStoriesLocal.textContent = String(metrics.stories.local);
    this.confirmStoriesMerged.textContent = String(metrics.stories.merged);
    this.confirmSrsLocal.textContent = String(metrics.srs.local);
    this.confirmSrsMerged.textContent = String(metrics.srs.merged);
    this.confirmSavedLocal.textContent = String(metrics.savedWords.local);
    this.confirmSavedMerged.textContent = String(metrics.savedWords.merged);

    this.confirmView.style.display = "flex";
    this.overlay.classList.add("open");
    this.overlay.setAttribute("aria-hidden", "false");
  }

  private hideConfirmView() {
    this.confirmView.style.display = "none";
    this.confirmStatusText.style.display = "none";
    this.currentImportState = null;
    this.importStringTextarea.value = "";
  }

  private setupConfirmScreen() {
    this.confirmNoBtn.addEventListener("click", () => this.hideConfirmView());
    this.confirmYesBtn.addEventListener("click", () => {
      if (!this.currentImportState) return;
      this.confirmStatusText.style.display = "none";
      const merged = mergeStates(getAppState(), this.currentImportState);
      if (saveAppState(merged)) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("rtc");
        cleanUrl.searchParams.delete("import");
        window.history.replaceState({}, document.title, cleanUrl.toString());

        this.confirmStatusText.textContent =
          "Progress successfully merged! Reloading...";
        this.confirmStatusText.style.color = "var(--secondary-color)";
        this.confirmStatusText.style.display = "block";
        setTimeout(() => window.location.reload(), 1200);
      } else {
        this.confirmStatusText.textContent =
          "Failed to write progress to local storage.";
        this.confirmStatusText.style.color = "#c0392b";
        this.confirmStatusText.style.display = "block";
      }
    });
  }

  private checkForImportQuery() {
    const params = new URLSearchParams(window.location.search);
    const rtcParam = params.get("rtc");
    if (rtcParam) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("rtc");
      window.history.replaceState({}, document.title, cleanUrl.toString());
      void this.handleIncomingRtcOffer(rtcParam);
    }

    const importParam = params.get("import");
    if (importParam) {
      void this.handleIncomingImportParam(importParam);
    }
  }

  private async handleIncomingRtcOffer(rtcParam: string) {
    try {
      const data = unpackSDPData(rtcParam);
      if (data && data.t === "o") {
        this.overlay.classList.add("open");
        this.overlay.setAttribute("aria-hidden", "false");
        this.resetSync();
        this.switchTab("scan");
        this.scannerSection.style.display = "none";
        this.answerQrSection.style.display = "flex";
        this.scanInstructions.style.display = "none";
        this.updateStatus("Scanned Offer URL. Generating Answer...");
        await this.startWebRTCSync(false, data);
      }
    } catch (e) {
      console.error("Failed to parse incoming RTC offer:", e);
    }
  }

  private async handleIncomingImportParam(importParam: string) {
    const state = await deserializeState(importParam);
    if (state) {
      setTimeout(() => this.showConfirmView(state), 200);
    } else {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("import");
      window.history.replaceState({}, document.title, cleanUrl.toString());
    }
  }
}

export function init() {
  new SyncUIController().init();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
