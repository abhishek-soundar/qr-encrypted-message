/**
 * Main Application Logic
 * Orchestrates UI interactions and crypto workflows
 *
 * NOTE: Removed duplicate `let` forward-declarations that conflicted
 * with function declarations in crypto.js (caused the "Identifier ... already
 * been declared" SyntaxError).
 *
 * This file provides robust calls to generator / download helpers and ensures
 * the QR container is visible before rendering so client-side libraries can
 * compute sizes.
 */

/* ---------------------------
   Defensive helper to assert API availability
   --------------------------- */
function requireFn(fn, name) {
  if (typeof fn !== "function") {
    throw new Error(`Required function "${name}" is not available. Make sure the script that defines it (e.g. crypto.js) is loaded before app.js`);
  }
  return fn;
}

/* =======================================================================
   Initialization
   ======================================================================= */
let lastEncryptedPayload = null;
let lastScannedQRData = null;

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
  try {
    // quick checks to give friendlier errors if a script didn't load
    // These are permissive: if a function is missing we log a friendly message
    // but continue so the UI can still be used partially.
    if (typeof window.encryptMessage !== "function") console.warn("[v0] encryptMessage not found; encryption will fail until crypto.js is loaded.");
    if (typeof window.generateQRCode !== "function") console.info("[v0] generateQRCode not found as global; app will attempt fallback generation.");
    if (typeof window.downloadQRAsImage !== "function") console.info("[v0] downloadQRAsImage not found as global; app will attempt fallback download.");
  } catch (err) {
    console.error("[v0] Initialization check failed:", err.message);
  }

  setupEventListeners();
  setupShowHidePassphrase();
  setupIterationsSlider();
  setupTabs();
  console.log("[v0] App initialized successfully");
}

/* =======================================================================
   Event Listeners - Encryption
   ======================================================================= */
function setupEventListeners() {
  // Encryption
  document.getElementById("encrypt-btn").addEventListener("click", handleEncrypt);
  document.getElementById("download-qr-btn").addEventListener("click", handleDownloadQR);
  document.getElementById("copy-payload-btn").addEventListener("click", handleCopyPayload);
  document.getElementById("show-details-btn").addEventListener("click", handleShowDetails);

  // Decryption - Camera
  document.getElementById("start-camera-btn").addEventListener("click", handleStartCamera);
  document.getElementById("stop-camera-btn").addEventListener("click", handleStopCamera);

  // Decryption - Upload
  document.getElementById("qr-file-input").addEventListener("change", handleFileUpload);

  // Decryption - Paste
  document.getElementById("parse-paste-btn").addEventListener("click", handleParsePaste);

  // Decrypt
  document.getElementById("decrypt-btn").addEventListener("click", handleDecrypt);
  document.getElementById("copy-decrypted-btn").addEventListener("click", handleCopyDecrypted);
  document.getElementById("show-decrypt-details-btn").addEventListener("click", handleShowDecryptDetails);
  document.getElementById("clear-decrypt-error-btn").addEventListener("click", handleClearDecryptError);

  // Demo
  document.getElementById("load-sample-btn").addEventListener("click", handleLoadSample);
  document.getElementById("export-sample-btn").addEventListener("click", handleExportSample);
  document.getElementById("import-sample-btn").addEventListener("click", handleImportSample);
}

/* =======================================================================
   Show/Hide Passphrase
   ======================================================================= */
function setupShowHidePassphrase() {
  const showEnc = document.getElementById("show-passphrase");
  if (showEnc) {
    showEnc.addEventListener("change", (e) => {
      const field = document.getElementById("passphrase");
      if (field) field.type = e.target.checked ? "text" : "password";
    });
  }

  const showDec = document.getElementById("show-decrypt-passphrase");
  if (showDec) {
    showDec.addEventListener("change", (e) => {
      const field = document.getElementById("decrypt-passphrase");
      if (field) field.type = e.target.checked ? "text" : "password";
    });
  }
}

/* =======================================================================
   Iterations Slider
   ======================================================================= */
function setupIterationsSlider() {
  const slider = document.getElementById("iterations");
  const display = document.getElementById("iterations-display");
  if (!slider || !display) return;

  slider.addEventListener("input", (e) => {
    display.value = e.target.value;
  });

  display.addEventListener("change", (e) => {
    slider.value = e.target.value;
  });
}

/* =======================================================================
   Tabs
   ======================================================================= */
function setupTabs() {
  const tabBtns = document.querySelectorAll(".tab-btn");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tabName = btn.getAttribute("data-tab");
      switchTab(tabName);
    });
  });
}
function switchTab(tabName) {
  document.querySelectorAll(".tab-content").forEach((tab) => tab.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach((btn) => btn.classList.remove("active"));

  const tabEl = document.getElementById(tabName);
  if (tabEl) tabEl.classList.add("active");
  const btnEl = document.querySelector(`[data-tab="${tabName}"]`);
  if (btnEl) btnEl.classList.add("active");
}

/* =======================================================================
   Encryption Workflow
   ======================================================================= */
async function handleEncrypt() {
  const messageElem = document.getElementById("message");
  const passElem = document.getElementById("passphrase");
  const iterElem = document.getElementById("iterations");

  const message = messageElem ? messageElem.value : "";
  const passphrase = passElem ? passElem.value : "";
  const iterations = Number.parseInt(iterElem ? iterElem.value : "150000", 10) || 150000;

  // Clear previous results
  const qrResultEl = document.getElementById("qr-result");
  const encryptErrorEl = document.getElementById("encrypt-error");
  if (qrResultEl) qrResultEl.style.display = "none";
  if (encryptErrorEl) encryptErrorEl.style.display = "none";

  // Validation
  if (!message.trim()) {
    showError("encrypt-error-msg", "Please enter a message.");
    if (encryptErrorEl) encryptErrorEl.style.display = "block";
    return;
  }

  if (!passphrase) {
    showError("encrypt-error-msg", "Please enter a passphrase.");
    if (encryptErrorEl) encryptErrorEl.style.display = "block";
    return;
  }

  if (passphrase.length < 6) {
    showError("encrypt-error-msg", "Passphrase too weak. Use at least 6 characters (12+ recommended).");
    if (encryptErrorEl) encryptErrorEl.style.display = "block";
    return;
  }

  if (iterations < 10000) {
    showError("encrypt-error-msg", "Too few iterations. Use at least 10,000.");
    if (encryptErrorEl) encryptErrorEl.style.display = "block";
    return;
  }

  try {
    console.log("[v0] Starting encryption...");
    const startTime = performance.now();

    // call encryptMessage from crypto.js (must be defined globally)
    const encryptFn = window.encryptMessage || (window.qrCrypto && window.qrCrypto.createEncryptedPayload);
    if (!encryptFn) throw new Error("encryptMessage function not found. Ensure crypto.js is loaded.");

    // Execute encryption (support two possible APIs)
    let encRes;
    if (window.qrCrypto && typeof window.qrCrypto.createEncryptedPayload === "function") {
      const payloadObj = await window.qrCrypto.createEncryptedPayload(message, passphrase, iterations);
      encRes = { salt: payloadObj.salt, iv: payloadObj.iv, ct: payloadObj.ct, iterations: payloadObj.iterations };
    } else {
      // expected signature: encryptMessage(plaintext, passphrase, iterations) -> { salt, iv, ct, iterations }
      encRes = await encryptFn(message, passphrase, iterations);
    }

    const endTime = performance.now();
    const derivationTime = endTime - startTime;
    console.log(`[v0] Encryption complete in ${derivationTime.toFixed(2)}ms`);

    // Create payload - prefer window.createPayload if present
    const createPayloadFn = window.createPayload || createPayloadFallback;
    const payload = createPayloadFn(encRes);
    lastEncryptedPayload = payload;

    // Encode for QR - prefer encodePayloadForQR if present
    const encodeFn = window.encodePayloadForQR || encodePayloadForQRFallback;
    const qrData = encodeFn(payload);
    console.log("[v0] QR data length:", qrData.length);

    // Prefer a global generateQRCode function if provided, else create a gen wrapper
    const genQr =
      (typeof window.generateQRCode === "function")
        ? window.generateQRCode
        : (window.QRCode
            ? ((data, containerId) => {
                // If QRCode.js (the qrcode.js lib) is present it expects an element and options.
                const container = document.getElementById(containerId);
                if (!container) throw new Error("QR container missing");
                container.innerHTML = "";
                try {
                  new window.QRCode(container, {
                    text: data,
                    width: 300,
                    height: 300,
                    colorDark: "#0f172a",
                    colorLight: "#ffffff",
                    correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.H : undefined
                  });
                } catch (err) {
                  // Some builds may offer toCanvas or other helpers; fallback gracefully
                  console.warn("[v0] qrcode.js direct render failed, using fallback:", err);
                  generateQRCodeFallback(data, containerId);
                }
              })
            : generateQRCodeFallback
          );

    // Ensure result panel is visible BEFORE rendering QR (many libs require visible container)
    if (qrResultEl) qrResultEl.style.display = "block";

    // Provide immediate visual feedback (loading placeholder)
    const qrContainer = document.getElementById("qr-container");
    if (qrContainer) {
      qrContainer.innerHTML = "";
      const loading = document.createElement("div");
      loading.textContent = "Generating QR...";
      loading.style.color = "#0f172a";
      loading.style.padding = "0.5rem 1rem";
      loading.style.background = "#fff";
      loading.style.borderRadius = "6px";
      qrContainer.appendChild(loading);
    }

    // Attempt to generate QR. genQr can be sync or async — handle both.
    try {
      await Promise.resolve(genQr(qrData, "qr-container"));
    } catch (gErr) {
      console.warn("[v0] Primary QR generation failed:", gErr);
      // last-resort: call fallback that will insert either a Google image or text
      try {
        generateQRCodeFallback(qrData, "qr-container");
      } catch (ff) {
        console.error("[v0] Fallback QR generation also failed:", ff);
      }
    }

    // Populate details (after QR generation; still fine to populate earlier but keep here)
    const detailSalt = document.getElementById("detail-salt");
    const detailIv = document.getElementById("detail-iv");
    const detailCt = document.getElementById("detail-ct");
    const detailPayload = document.getElementById("detail-payload");

    if (detailSalt) detailSalt.textContent = encRes.salt;
    if (detailIv) detailIv.textContent = encRes.iv;
    if (detailCt) detailCt.textContent = encRes.ct;

    // serializePayload may be provided by crypto.js; otherwise fallback
    const serializeFn = window.serializePayload || ((p) => JSON.stringify(p));
    if (detailPayload) detailPayload.textContent = serializeFn(payload);

    // Ensure details panel is hidden initially
    const encDetails = document.getElementById("encryption-details");
    if (encDetails) encDetails.style.display = "none";

    if (typeof showNotification === "function") {
      showNotification(`✓ Encrypted in ${derivationTime.toFixed(0)}ms (iterations: ${iterations})`, "success");
    } else if (window.showNotification) {
      window.showNotification(`✓ Encrypted in ${derivationTime.toFixed(0)}ms (iterations: ${iterations})`, "success");
    } else {
      console.info(`✓ Encrypted in ${derivationTime.toFixed(0)}ms (iterations: ${iterations})`);
    }
  } catch (e) {
    console.error("[v0] Encryption error:", e);
    showError("encrypt-error-msg", e.message || String(e));
    const encryptErrorEl2 = document.getElementById("encrypt-error");
    if (encryptErrorEl2) encryptErrorEl2.style.display = "block";
  }
}

function handleDownloadQR() {
  try {
    const downloadFn = window.downloadQRAsImage || downloadQRAsImageFallback;
    const res = downloadFn("qr-container", "encrypted-message-qr.png");
    // Some downloadFns may be async, but they typically trigger immediate download
    if (res && typeof res.then === "function") {
      res.then(() => {
        if (window.showNotification) window.showNotification("QR image downloaded", "success");
      }).catch((err) => {
        if (window.showNotification) window.showNotification("Download failed: " + err.message, "error");
      });
    } else {
      if (window.showNotification) window.showNotification("QR image downloaded", "success");
    }
  } catch (e) {
    if (window.showNotification) window.showNotification(e.message || "Download failed", "error");
    else console.error(e);
  }
}

async function handleCopyPayload() {
  if (!lastEncryptedPayload) {
    if (window.showNotification) window.showNotification("Nothing to copy", "error");
    return;
  }

  try {
    const json = (window.serializePayload || ((p) => JSON.stringify(p)))(lastEncryptedPayload);
    const encoded = btoa(json);
    const copyFn = window.copyToClipboard || copyToClipboardFallback;
    const success = await copyFn(encoded);
    if (window.showNotification) window.showNotification(success ? "Payload copied to clipboard" : "Copy failed", success ? "success" : "error");
  } catch (e) {
    if (window.showNotification) window.showNotification("Copy failed: " + (e.message || e), "error");
  }
}

function handleShowDetails() {
  const panel = document.getElementById("encryption-details");
  if (panel) panel.style.display = panel.style.display === "none" ? "block" : "none";
}

/* =======================================================================
   Decryption - Camera / File / Paste flows
   ======================================================================= */
async function handleStartCamera() {
  try {
    const cameraContainer = document.getElementById("camera-container");
    if (cameraContainer) cameraContainer.style.display = "block";
    const startBtn = document.getElementById("start-camera-btn");
    if (startBtn) startBtn.disabled = true;
    const status = document.getElementById("camera-status");
    if (status) status.textContent = "Initializing camera...";

    const startFn = window.startCameraScanner || window.startCameraScannerFallback;
    await startFn(
      "preview",
      (qrData) => {
        lastScannedQRData = qrData;
        if (status) status.textContent = "✓ QR code detected!";
        if (startBtn) startBtn.disabled = false;
        handleQRDetected(qrData);
      },
      (error) => {
        if (status) status.textContent = `❌ ${error.message || error}`;
        if (startBtn) startBtn.disabled = false;
      }
    );

    if (status) status.textContent = "🔍 Scanning... point at a QR code";
  } catch (e) {
    const status = document.getElementById("camera-status");
    if (status) status.textContent = `❌ ${e.message || e}`;
    const startBtn = document.getElementById("start-camera-btn");
    if (startBtn) startBtn.disabled = false;
  }
}

function handleStopCamera() {
  const stopFn = window.stopCameraScanner || window.stopCameraScannerFallback;
  try {
    stopFn();
  } catch (e) {
    console.warn("[v0] stop camera failed", e);
  }
  const cameraContainer = document.getElementById("camera-container");
  if (cameraContainer) cameraContainer.style.display = "none";
  const status = document.getElementById("camera-status");
  if (status) status.textContent = "";
  const startBtn = document.getElementById("start-camera-btn");
  if (startBtn) startBtn.disabled = false;
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const uploadStatus = document.getElementById("upload-status");
  if (uploadStatus) uploadStatus.textContent = "Processing image...";

  const scanFn = window.scanQRFromFile || window.scanQRFromFileFallback;
  scanFn(
    file,
    (qrData) => {
      lastScannedQRData = qrData;
      if (uploadStatus) uploadStatus.textContent = "✓ QR code detected!";
      handleQRDetected(qrData);
    },
    (error) => {
      if (uploadStatus) uploadStatus.textContent = `❌ ${error.message || error}`;
    }
  );
}

function handleParsePaste() {
  const pasted = (document.getElementById("payload-paste") || {}).value || "";

  if (!pasted.trim()) {
    if (window.showNotification) window.showNotification("Please paste a payload", "error");
    return;
  }

  try {
    lastScannedQRData = pasted.trim();
    handleQRDetected(pasted.trim());
  } catch (e) {
    if (window.showNotification) window.showNotification(e.message || e, "error");
  }
}

/* =======================================================================
   QR Detected - Common Handler
   ======================================================================= */
function handleQRDetected(qrData) {
  try {
    console.log("[v0] QR detected, length:", qrData.length);

    // Try decode payload using global helper or fallback
    const decodeFn = window.decodePayloadFromQR || decodePayloadFromQRFallback;
    const payload = decodeFn(qrData);

    const validateFn = window.validatePayload || validatePayloadFallback;
    validateFn(payload);

    // Show decrypt form
    const decryptForm = document.getElementById("decrypt-form");
    if (decryptForm) decryptForm.style.display = "block";
    const decryptResult = document.getElementById("decrypt-result");
    if (decryptResult) decryptResult.style.display = "none";
    const decryptError = document.getElementById("decrypt-error");
    if (decryptError) decryptError.style.display = "none";
    const pass = document.getElementById("decrypt-passphrase");
    if (pass) pass.focus();

    if (window.showNotification) window.showNotification("QR code loaded — enter passphrase to decrypt", "success");

    // store the payload as lastScannedQRData so decrypt handler can use it
    lastScannedQRData = qrData;
  } catch (e) {
    console.error("[v0] QR decode error:", e);
    showError("decrypt-error-msg", e.message || String(e));
    const decryptError = document.getElementById("decrypt-error");
    if (decryptError) decryptError.style.display = "block";
  }
}

/* =======================================================================
   Decryption Handler
   ======================================================================= */
async function handleDecrypt() {
  if (!lastScannedQRData) {
    if (window.showNotification) window.showNotification("No QR loaded. Scan or paste first.", "error");
    return;
  }

  const passphrase = (document.getElementById("decrypt-passphrase") || {}).value || "";
  if (!passphrase) {
    if (window.showNotification) window.showNotification("Please enter the passphrase", "error");
    return;
  }

  const decryptResult = document.getElementById("decrypt-result");
  const decryptError = document.getElementById("decrypt-error");
  if (decryptResult) decryptResult.style.display = "none";
  if (decryptError) decryptError.style.display = "none";

  try {
    console.log("[v0] Decrypting...");
    const startTime = performance.now();

    const decodeFn = window.decodePayloadFromQR || decodePayloadFromQRFallback;
    const payload = decodeFn(lastScannedQRData);
    const validateFn = window.validatePayload || validatePayloadFallback;
    validateFn(payload);

    // decryptMessage is expected to accept (ct, iv, salt, passphrase, iterations)
    const decryptFn = window.decryptMessage || (window.qrCrypto && (async (ct, iv, salt, pass, iter) => {
      const payloadObj = { ct, iv, salt, iterations: iter };
      const r = await window.qrCrypto.decryptPayloadWithPassphrase(payloadObj, pass);
      return r.plaintext;
    }));

    if (!decryptFn) throw new Error("decryptMessage function not found.");

    const plaintext = await decryptFn(payload.ct, payload.iv, payload.salt, passphrase, payload.iterations);

    const endTime = performance.now();
    const decryptTime = endTime - startTime;
    console.log(`[v0] Decryption successful in ${decryptTime.toFixed(2)}ms`);

    // Compute key hash using deriveKeyFromPassphrase + getKeyHash if available
    let keyHash = "N/A";
    if (typeof window.deriveKeyFromPassphrase === "function" && typeof window.getKeyHash === "function") {
      const base64ToBufFn = window.base64ToBuf || base64ToBuf;
      const key = await window.deriveKeyFromPassphrase(passphrase, base64ToBufFn(payload.salt), payload.iterations);
      keyHash = await window.getKeyHash(key);
    }

    // Show result
    const decryptedElem = document.getElementById("decrypted-message");
    if (decryptedElem) decryptedElem.textContent = plaintext;
    const keyHashElem = document.getElementById("detail-key-hash");
    if (keyHashElem) keyHashElem.textContent = keyHash;
    const iterElem = document.getElementById("detail-iterations-used");
    if (iterElem) iterElem.textContent = payload.iterations;
    const algElem = document.getElementById("detail-alg-used");
    if (algElem) algElem.textContent = `${payload.alg} / ${payload.kdf}`;
    const timeElem = document.getElementById("detail-decrypt-time");
    if (timeElem) timeElem.textContent = `${decryptTime.toFixed(2)}ms`;

    if (decryptResult) decryptResult.style.display = "block";
    const decryptDetails = document.getElementById("decrypt-details");
    if (decryptDetails) decryptDetails.style.display = "none";

    if (window.showNotification) window.showNotification(`✓ Decrypted in ${decryptTime.toFixed(0)}ms`, "success");
  } catch (e) {
    console.error("[v0] Decryption error:", e);
    showError("decrypt-error-msg", e.message || String(e));
    const decryptError2 = document.getElementById("decrypt-error");
    if (decryptError2) decryptError2.style.display = "block";
  }
}

async function handleCopyDecrypted() {
  const text = (document.getElementById("decrypted-message") || {}).textContent || "";
  const copyFn = window.copyToClipboard || copyToClipboardFallback;
  const success = await copyFn(text);
  if (window.showNotification) window.showNotification(success ? "Message copied" : "Copy failed", success ? "success" : "error");
}

function handleShowDecryptDetails() {
  const panel = document.getElementById("decrypt-details");
  if (panel) panel.style.display = panel.style.display === "none" ? "block" : "none";
}

function handleClearDecryptError() {
  const decryptError = document.getElementById("decrypt-error");
  if (decryptError) decryptError.style.display = "none";
  const decryptForm = document.getElementById("decrypt-form");
  if (decryptForm) decryptForm.style.display = "none";
  lastScannedQRData = null;
}

/* =======================================================================
   Demo functions
   ======================================================================= */
async function handleLoadSample() {
  const sampleMessage = "Meet at coffee shop at 3pm - bring the encrypted files";
  const samplePassphrase = "ClassroomDemo123!";

  const msg = document.getElementById("message");
  const pass = document.getElementById("passphrase");
  if (msg) msg.value = sampleMessage;
  if (pass) {
    pass.value = samplePassphrase;
    pass.type = "text";
  }
  const show = document.getElementById("show-passphrase");
  if (show) show.checked = true;

  const demoStatus = document.getElementById("demo-status");
  if (demoStatus) demoStatus.textContent =
    '✓ Sample message loaded. Click "Encrypt & Generate QR" to proceed.';
}

function handleExportSample() {
  if (!lastEncryptedPayload) {
    const demoStatus = document.getElementById("demo-status");
    if (demoStatus) demoStatus.textContent = "❌ No encrypted message yet. Encrypt something first.";
    return;
  }

  const json = (window.serializePayload || ((p) => JSON.stringify(p)))(lastEncryptedPayload);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `qr-payload-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);

  const demoStatus = document.getElementById("demo-status");
  if (demoStatus) demoStatus.textContent = "✓ Payload exported";
}

function handleImportSample() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";

  input.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const payload = JSON.parse(event.target.result);
        (window.validatePayload || validatePayloadFallback)(payload);

        lastEncryptedPayload = payload;
        lastScannedQRData = (window.encodePayloadForQR || encodePayloadForQRFallback)(payload);

        // Show decrypt form
        const decryptForm = document.getElementById("decrypt-form");
        if (decryptForm) decryptForm.style.display = "block";
        const decryptResult = document.getElementById("decrypt-result");
        if (decryptResult) decryptResult.style.display = "none";
        const decryptError = document.getElementById("decrypt-error");
        if (decryptError) decryptError.style.display = "none";
        const pass = document.getElementById("decrypt-passphrase");
        if (pass) pass.focus();

        const demoStatus = document.getElementById("demo-status");
        if (demoStatus) demoStatus.textContent = "✓ Payload imported. Enter passphrase to decrypt.";
      } catch (err) {
        const demoStatus = document.getElementById("demo-status");
        if (demoStatus) demoStatus.textContent = `❌ Invalid payload: ${err.message}`;
      }
    };
    reader.readAsText(file);
  });

  input.click();
}

/* =======================================================================
   Utilities: minimal fallbacks (so app doesn't crash if some helpers missing)
   ======================================================================= */

function showError(elementId, message) {
  const elem = document.getElementById(elementId);
  if (elem) elem.textContent = message;
}

/* Fallbacks used in some places if global functions are not provided */
function createPayloadFallback(encRes) {
  return {
    v: 1,
    alg: "AES-GCM",
    kdf: "PBKDF2",
    keyLen: 256,
    iterations: encRes.iterations,
    salt: encRes.salt,
    iv: encRes.iv,
    ct: encRes.ct,
    meta: { createdAt: new Date().toISOString() }
  };
}

function encodePayloadForQRFallback(payload) {
  return btoa(JSON.stringify(payload));
}

function generateQRCodeFallback(data, containerId) {
  try {
    const container = document.getElementById(containerId);
    if (!container) throw new Error("QR container not found for fallback");

    // First attempt: use qrcode.js if present
    if (window.QRCode) {
      try {
        container.innerHTML = "";
        new window.QRCode(container, {
          text: data,
          width: 300,
          height: 300,
        });
        return;
      } catch (e) {
        console.warn("[v0] qrcode.js fallback failed:", e);
      }
    }

    // Second attempt: insert Google Charts image (works online)
    try {
      container.innerHTML = "";
      const googleUrl = "https://chart.googleapis.com/chart?chs=300x300&cht=qr&chl=" + encodeURIComponent(data);
      const img = document.createElement("img");
      img.alt = "QR code (fallback)";
      img.width = 300;
      img.height = 300;
      img.src = googleUrl;
      img.style.borderRadius = "6px";
      img.style.boxShadow = "0 8px 20px rgba(2,6,23,0.6)";
      container.appendChild(img);
      return;
    } catch (e2) {
      console.warn("[v0] google charts fallback failed:", e2);
    }

    // If all else fails, show helpful text so user knows
    container.innerHTML = "<div style='color:#0f172a;background:#fff;padding:8px;border-radius:6px;'>QR generation failed — check console for details.</div>";
  } catch (e) {
    console.error("[v0] generateQRCodeFallback error:", e);
  }
}

function downloadQRAsImageFallback(containerId, filename = "qr.png") {
  const container = document.getElementById(containerId);
  const canvas = container ? container.querySelector("canvas") : null;
  if (canvas) {
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = filename;
    link.click();
    return;
  }

  // if there's an img element, attempt to download it
  const img = container ? container.querySelector("img") : null;
  if (img && img.src) {
    // If data URL or cross origin allowed, trigger download
    if (img.src.startsWith("data:")) {
      const a = document.createElement("a");
      a.href = img.src;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    // Try draw to canvas then download
    const tempImg = new Image();
    tempImg.crossOrigin = "anonymous";
    tempImg.onload = () => {
      const c = document.createElement("canvas");
      c.width = tempImg.naturalWidth || 300;
      c.height = tempImg.naturalHeight || 300;
      const ctx = c.getContext("2d");
      ctx.drawImage(tempImg, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    tempImg.onerror = () => {
      // final fallback: open image in new tab so user can right-click/save
      window.open(img.src, "_blank");
    };
    tempImg.src = img.src;
    return;
  }

  throw new Error("No QR image found in container (no <canvas> or <img>).");
}

async function copyToClipboardFallback(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    return false;
  }
}

function decodePayloadFromQRFallback(encoded) {
  // Try base64 then raw json
  try {
    const json = atob(encoded);
    return JSON.parse(json);
  } catch (e) {
    try {
      return JSON.parse(encoded);
    } catch (e2) {
      throw new Error("Invalid QR payload (not base64 or JSON)");
    }
  }
}

function validatePayloadFallback(payload) {
  if (!payload || typeof payload !== "object") throw new Error("Payload must be an object");
  if (payload.v !== 1) throw new Error("Unsupported payload version: " + payload.v);
  if (payload.alg !== "AES-GCM") throw new Error("Unsupported algorithm: " + payload.alg);
  if (payload.kdf !== "PBKDF2") throw new Error("Unsupported KDF: " + payload.kdf);
  if (!payload.salt || !payload.iv || !payload.ct || !payload.iterations) throw new Error("Missing required fields in payload");
}

/* end of file */
