/**
 * Camera Scanner for QR Codes
 * Integrates jsQR library for real-time decoding
 */

// Declare jsQR variable as global
const jsQR = window.jsQR

let videoStream = null
let scanningActive = false

/**
 * Start camera and begin QR scanning
 * @param {string} videoElementId - ID of video element
 * @param {Function} onDetected - Callback when QR is detected
 * @param {Function} onError - Callback on error
 */
async function startCameraScanner(videoElementId, onDetected, onError) {
  try {
    const videoElement = document.getElementById(videoElementId)
    if (!videoElement) {
      throw new Error("Video element not found")
    }

    // Request camera access
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    })

    videoStream = stream
    videoElement.srcObject = stream
    scanningActive = true

    // Start scanning loop
    const scanLoop = () => {
      if (!scanningActive) return

      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d")

      canvas.width = videoElement.videoWidth
      canvas.height = videoElement.videoHeight

      if (canvas.width === 0 || canvas.height === 0) {
        // Video not ready yet
        requestAnimationFrame(scanLoop)
        return
      }

      ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

      try {
        // jsQR is global from CDN
        if (typeof jsQR !== "undefined") {
          const qrCode = jsQR(imageData.data, imageData.width, imageData.height)
          if (qrCode) {
            console.log("[v0] QR detected via camera")
            onDetected(qrCode.data)
            scanningActive = false // Stop scanning after detection
            return
          }
        }
      } catch (e) {
        // Continue scanning
        console.error("[v0] Scan error:", e)
      }

      requestAnimationFrame(scanLoop)
    }

    scanLoop()
  } catch (e) {
    if (onError) {
      onError(e)
    } else {
      console.error("[v0] Camera access failed:", e)
    }
  }
}

/**
 * Stop camera scanner
 */
function stopCameraScanner() {
  scanningActive = false
  if (videoStream) {
    videoStream.getTracks().forEach((track) => track.stop())
    videoStream = null
  }
}

/**
 * Scan QR from uploaded image file
 * @param {File} file - Image file
 * @param {Function} onDetected - Callback with QR data
 * @param {Function} onError - Callback on error
 */
function scanQRFromFile(file, onDetected, onError) {
  const reader = new FileReader()

  reader.onload = (event) => {
    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext("2d")
        ctx.drawImage(img, 0, 0)

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

        // jsQR is global from CDN
        if (typeof jsQR !== "undefined") {
          const qrCode = jsQR(imageData.data, imageData.width, imageData.height)
          if (qrCode) {
            console.log("[v0] QR detected from file upload")
            onDetected(qrCode.data)
          } else {
            onError(new Error("No QR code found in image"))
          }
        } else {
          onError(new Error("jsQR library not loaded"))
        }
      } catch (e) {
        onError(e)
      }
    }

    img.onerror = () => {
      onError(new Error("Failed to load image"))
    }

    img.src = event.target.result
  }

  reader.onerror = () => {
    onError(new Error("Failed to read file"))
  }

  reader.readAsDataURL(file)
}
