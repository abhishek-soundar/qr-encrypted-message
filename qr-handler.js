/**
 * qr-handler.js - robust QR generation + download
 *
 * Strategy:
 * - Immediately show a Google Charts image as a reliable visible QR (online).
 * - Then attempt local renderers (qrcode.js, qrcode-generator). If they succeed,
 *   replace the Google image with the local output so downloads are offline.
 * - downloadQRAsImage supports canvas/img/svg and will work with any of the outputs.
 *
 * Note: This file is intentionally verbose in console logs to help debugging.
 */

// --- small helpers ----------------------------------------------------------

function clearContainer(container) {
  container.innerHTML = "";
  container.style.minHeight = "320px";
  container.style.display = "flex";
  container.style.alignItems = "center";
  container.style.justifyContent = "center";
}

function containerHasQr(container) {
  return !!(container.querySelector("canvas") || container.querySelector("img") || container.querySelector("svg"));
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      // already loaded
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load script: " + src));
    document.head.appendChild(s);
  });
}

function insertGoogleImage(container, data) {
  const googleUrl = "https://chart.googleapis.com/chart?chs=300x300&cht=qr&chl=" + encodeURIComponent(data);
  const img = document.createElement("img");
  img.alt = "QR code (fallback)";
  img.width = 300;
  img.height = 300;
  img.src = googleUrl;
  img.style.borderRadius = "6px";
  img.style.boxShadow = "0 8px 20px rgba(2,6,23,0.6)";
  // Clear and append
  container.innerHTML = "";
  container.appendChild(img);
  return img;
}

// --- Public: generateQRCode ------------------------------------------------

/**
 * Generate and display QR code.
 * This first places a reliable Google Charts image, then tries to replace it
 * with client-side renderers for offline use.
 *
 * @param {string} data
 * @param {string} containerId
 */
async function generateQRCode(data, containerId) {
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error("Container not found: " + containerId);
  }

  clearContainer(container);

  // 0) Immediately show Google image so user sees something right away
  try {
    insertGoogleImage(container, data);
  } catch (err) {
    console.warn("[v0] Failed to insert Google image fallback:", err);
  }

  // 1) Try qrcode.js (already loaded via CDN in index.html)
  let localRendered = false;
  try {
    if (typeof window.QRCode === "function" || typeof window.QRCode === "object") {
      try {
        // Attempt to render. Some builds may throw on large payloads.
        // We render into a temporary wrapper and if successful swap it into container.
        const tmp = document.createElement("div");
        new window.QRCode(tmp, {
          text: data,
          width: 300,
          height: 300,
          colorDark: "#0f172a",
          colorLight: "#ffffff",
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.H : undefined,
        });

        // check if QR created
        if (containerHasQr(tmp)) {
          container.innerHTML = "";
          // move children to container
          while (tmp.firstChild) container.appendChild(tmp.firstChild);
          localRendered = true;
          console.info("[v0] QR rendered by qrcode.js and inserted.");
        } else {
          console.warn("[v0] qrcode.js did not render any element (empty).");
        }
      } catch (err) {
        console.warn("[v0] qrcode.js threw while rendering:", err);
      }
    } else {
      console.info("[v0] qrcode.js not available in window.");
    }
  } catch (e) {
    console.warn("[v0] qrcode.js check failed:", e);
  }

  if (localRendered) return;

  // 2) Try dynamically loading qrcode-generator (v1.4.4) and render SVG
  try {
    // load script if necessary
    if (typeof window.qrcode === "undefined" && typeof window.qrcodegen === "undefined") {
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js");
      console.info("[v0] qrcode-generator loaded dynamically.");
    } else {
      console.info("[v0] qrcode-generator already present.");
    }

    // try to use qrcode-generator API
    if (typeof window.qrcode === "function" || typeof window.qrcode === "object") {
      try {
        // many builds expose `qrcode(typeNumber, errorCorrectionLevel)`
        const qr = window.qrcode(0, "H");
        qr.addData(data);
        qr.make();

        let svgString = null;
        if (typeof qr.createSvgTag === "function") {
          svgString = qr.createSvgTag(6, 4);
        } else if (typeof qr.createImgTag === "function") {
          const imgTag = qr.createImgTag(6, 4);
          const tmp = document.createElement("div");
          tmp.innerHTML = imgTag;
          const imgEl = tmp.querySelector("img");
          if (imgEl) {
            container.innerHTML = "";
            container.appendChild(imgEl);
            localRendered = true;
            console.info("[v0] QR rendered by qrcode-generator (imgTag).");
          }
        } else if (typeof qr.createTableTag === "function") {
          const table = qr.createTableTag(6, 4);
          container.innerHTML = "";
          container.appendChild(table);
          localRendered = true;
          console.info("[v0] QR rendered by qrcode-generator (table).");
        }

        if (svgString) {
          container.innerHTML = svgString;
          const svg = container.querySelector("svg");
          if (svg) {
            svg.setAttribute("width", "300");
            svg.setAttribute("height", "300");
            svg.style.borderRadius = "6px";
            svg.style.boxShadow = "0 8px 20px rgba(2,6,23,0.6)";
            localRendered = true;
            console.info("[v0] QR rendered by qrcode-generator (SVG).");
          }
        }
      } catch (err) {
        console.warn("[v0] qrcode-generator render attempt failed:", err);
      }
    } else {
      console.warn("[v0] qrcode-generator not found after load attempt.");
    }
  } catch (e) {
    console.warn("[v0] Failed to load or run qrcode-generator:", e);
  }

  if (localRendered) return;

  // 3) If none of local renderers worked, we leave the Google image in place (already set)
  console.warn("[v0] Using Google Charts image fallback. Local renderers did not succeed.");
}

// --- downloadQRAsImage (robust) ---------------------------------------------

function downloadQRAsImage(containerId, filename = "encrypted-message-qr.png") {
  const container = document.getElementById(containerId);
  if (!container) throw new Error("QR container not found");

  // Canvas
  const canvas = container.querySelector("canvas");
  if (canvas) {
    try {
      const dataUrl = canvas.toDataURL("image/png");
      triggerDownload(dataUrl, filename);
      return;
    } catch (err) {
      console.warn("[v0] canvas toDataURL failed:", err);
    }
  }

  // IMG
  const img = container.querySelector("img");
  if (img && img.src) {
    if (img.src.startsWith("data:")) {
      triggerDownload(img.src, filename);
      return;
    }
    const tempImg = new Image();
    tempImg.crossOrigin = "anonymous";
    tempImg.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = tempImg.naturalWidth || 300;
        c.height = tempImg.naturalHeight || 300;
        const ctx = c.getContext("2d");
        ctx.drawImage(tempImg, 0, 0, c.width, c.height);
        const dataUrl = c.toDataURL("image/png");
        triggerDownload(dataUrl, filename);
      } catch (err) {
        console.warn("[v0] drawing img to canvas failed:", err);
        triggerDownload(img.src, filename);
      }
    };
    tempImg.onerror = () => {
      triggerDownload(img.src, filename);
    };
    tempImg.src = img.src;
    return;
  }

  // SVG
  const svg = container.querySelector("svg");
  if (svg) {
    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(svg);
    if (!svgString.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
      svgString = svgString.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    try {
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const image = new Image();
      image.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = image.naturalWidth || 300;
          c.height = image.naturalHeight || 300;
          const ctx = c.getContext("2d");
          ctx.drawImage(image, 0, 0);
          const pngData = c.toDataURL("image/png");
          triggerDownload(pngData, filename);
        } catch (err) {
          triggerDownload(url, filename.replace(/\.png$/, ".svg"));
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      image.onerror = () => {
        triggerDownload(url, filename.replace(/\.png$/, ".svg"));
        URL.revokeObjectURL(url);
      };
      image.src = url;
      return;
    } catch (err) {
      console.warn("[v0] SVG conversion failed:", err);
    }
  }

  throw new Error("No QR image found in container (no <canvas>, <img>, or <svg>).");
}

function triggerDownload(urlOrDataUrl, filename) {
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = urlOrDataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
  }, 100);
}

// --- clipboard / notification helpers (unchanged) --------------------------

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    console.error("[v0] Copy failed:", e);
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand("copy");
      document.body.removeChild(textArea);
      return true;
    } catch (e2) {
      document.body.removeChild(textArea);
      return false;
    }
  }
}

function showNotification(message, type = "success", duration = 2000) {
  const div = document.createElement("div");
  div.className = `notification notification-${type}`;
  div.textContent = message;
  div.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 1rem;
    background-color: ${type === "success" ? "#10b981" : "#ef4444"};
    color: white;
    border-radius: 6px;
    z-index: 1000;
    font-weight: 500;
    box-shadow: 0 4px 6px rgba(0,0,0,0.3);
    animation: slideIn 0.3s ease;
  `;
  if (!document.getElementById("notification-styles")) {
    const style = document.createElement("style");
    style.id = "notification-styles";
    style.textContent = `
      @keyframes slideIn { from { transform: translateX(400px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
      @keyframes slideOut { from { transform: translateX(0); opacity: 1; } to { transform: translateX(400px); opacity: 0; } }
    `;
    document.head.appendChild(style);
  }
  document.body.appendChild(div);
  setTimeout(() => {
    div.style.animation = "slideOut 0.3s ease";
    setTimeout(() => {
      if (document.body.contains(div)) document.body.removeChild(div);
    }, 300);
  }, duration);
}
