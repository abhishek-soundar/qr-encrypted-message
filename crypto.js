/**
 * Crypto Utilities for QR-Encrypted Message Demo
 * Uses Web Crypto API (SubtleCrypto)
 *
 * Functions:
 * - generateSalt: Create random salt for key derivation
 * - deriveKeyFromPassphrase: PBKDF2-based key derivation
 * - encryptMessage: AES-256-GCM encryption
 * - decryptMessage: AES-256-GCM decryption
 * - base64/buffer helpers
 */

// ============================================================================
// Base64 & Buffer Utilities
// ============================================================================

/**
 * Convert Uint8Array to base64 string
 */
function bufToBase64(buf) {
  if (!(buf instanceof Uint8Array)) {
    throw new Error("Expected Uint8Array")
  }
  return btoa(String.fromCharCode(...buf))
}

/**
 * Convert base64 string to Uint8Array
 */
function base64ToBuf(b64) {
  try {
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  } catch (e) {
    throw new Error("Invalid base64: " + e.message)
  }
}

/**
 * Convert string to Uint8Array
 */
function strToBuf(str) {
  return new TextEncoder().encode(str)
}

/**
 * Convert Uint8Array to string
 */
function bufToStr(buf) {
  return new TextDecoder().decode(buf)
}

// ============================================================================
// Key Derivation
// ============================================================================

/**
 * Generate random salt
 * @param {number} len - Length in bytes (default 16)
 * @returns {Uint8Array} Random salt
 */
function generateSalt(len = 16) {
  const salt = new Uint8Array(len)
  crypto.getRandomValues(salt)
  return salt
}

/**
 * Derive a CryptoKey from passphrase using PBKDF2 + SHA-256
 * @param {string} passphrase - User password
 * @param {Uint8Array} salt - Random salt
 * @param {number} iterations - PBKDF2 iterations (default 150000)
 * @param {number} keyLen - Key length in bits (default 256 for AES-256)
 * @returns {Promise<CryptoKey>} Derived CryptoKey
 */
async function deriveKeyFromPassphrase(passphrase, salt, iterations = 150000, keyLen = 256) {
  // Convert passphrase to bytes and import as raw key
  const passphraseKey = await crypto.subtle.importKey("raw", strToBuf(passphrase), { name: "PBKDF2" }, false, [
    "deriveKey",
  ])

  // Derive key using PBKDF2
  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: iterations,
      hash: "SHA-256",
    },
    passphraseKey,
    {
      name: "AES-GCM",
      length: keyLen,
    },
    false, // not extractable
    ["encrypt", "decrypt"],
  )

  return derivedKey
}

/**
 * Compute SHA-256 hash of the derived key (for display purposes)
 * @param {CryptoKey} key - The derived key
 * @returns {Promise<string>} Hex hash of key material
 */
async function getKeyHash(key) {
  try {
    // This is for demo purposes; in production, avoid extracting keys
    const extracted = await crypto.subtle.exportKey("raw", key)
    const hashBuffer = await crypto.subtle.digest("SHA-256", extracted)
    return bufToHex(new Uint8Array(hashBuffer))
  } catch (e) {
    return "N/A (key non-extractable in production)"
  }
}

/**
 * Convert buffer to hex string
 */
function bufToHex(buf) {
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .substring(0, 32) // Show first 32 chars (16 bytes)
}

// ============================================================================
// Encryption / Decryption
// ============================================================================

/**
 * Encrypt a message using AES-256-GCM
 * @param {string} plaintext - Message to encrypt
 * @param {CryptoKey} key - Derived encryption key
 * @returns {Promise<{iv: string, ct: string}>} IV and ciphertext as base64
 */
async function encryptWithKey(plaintext, key) {
  // Generate 12-byte IV (nonce) for AES-GCM
  const iv = crypto.getRandomValues(new Uint8Array(12))

  // Encrypt
  const ciphertextBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, strToBuf(plaintext))

  return {
    iv: bufToBase64(iv),
    ct: bufToBase64(new Uint8Array(ciphertextBuf)),
  }
}

/**
 * Decrypt a message using AES-256-GCM
 * @param {string} ctBase64 - Ciphertext as base64
 * @param {string} ivBase64 - IV as base64
 * @param {CryptoKey} key - Derived decryption key
 * @returns {Promise<string>} Decrypted plaintext
 * @throws {Error} If decryption fails (wrong key, corrupted data)
 */
async function decryptWithKey(ctBase64, ivBase64, key) {
  const iv = base64ToBuf(ivBase64)
  const ctBuf = base64ToBuf(ctBase64)

  const plaintextBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, ctBuf)

  return bufToStr(new Uint8Array(plaintextBuf))
}

// ============================================================================
// High-level Encrypt & Decrypt Functions
// ============================================================================

/**
 * Complete encryption workflow: generate salt, derive key, encrypt
 * @param {string} plaintext - Message
 * @param {string} passphrase - User password
 * @param {number} iterations - PBKDF2 iterations
 * @returns {Promise<{salt: string, iv: string, ct: string, iterations: number}>}
 */
async function encryptMessage(plaintext, passphrase, iterations = 150000) {
  try {
    // Generate salt
    const salt = generateSalt(16)

    // Derive key from passphrase
    const key = await deriveKeyFromPassphrase(passphrase, salt, iterations)

    // Encrypt
    const { iv, ct } = await encryptWithKey(plaintext, key)

    return {
      salt: bufToBase64(salt),
      iv,
      ct,
      iterations,
    }
  } catch (e) {
    throw new Error("Encryption failed: " + e.message)
  }
}

/**
 * Complete decryption workflow: derive key from stored salt, decrypt
 * @param {string} ctBase64 - Ciphertext as base64
 * @param {string} ivBase64 - IV as base64
 * @param {string} saltBase64 - Salt as base64
 * @param {string} passphrase - User password
 * @param {number} iterations - PBKDF2 iterations used during encryption
 * @returns {Promise<string>} Decrypted plaintext
 * @throws {Error} If decryption fails
 */
async function decryptMessage(ctBase64, ivBase64, saltBase64, passphrase, iterations = 150000) {
  try {
    // Reconstruct salt from base64
    const salt = base64ToBuf(saltBase64)

    // Derive key from passphrase (must match the salt & iterations used during encryption)
    const key = await deriveKeyFromPassphrase(passphrase, salt, iterations)

    // Decrypt
    return await decryptWithKey(ctBase64, ivBase64, key)
  } catch (e) {
    throw new Error("Decryption failed — incorrect passphrase or corrupted data")
  }
}

// ============================================================================
// Payload Packing & Unpacking
// ============================================================================

/**
 * Create a QR payload JSON object with all encryption metadata
 * @param {Object} encRes - Result from encryptMessage
 * @returns {Object} Payload object
 */
function createPayload(encRes) {
  return {
    v: 1,
    alg: "AES-GCM",
    kdf: "PBKDF2",
    keyLen: 256,
    iterations: encRes.iterations,
    salt: encRes.salt,
    iv: encRes.iv,
    ct: encRes.ct,
    meta: {
      createdAt: new Date().toISOString(),
    },
  }
}

/**
 * Serialize payload to JSON string
 * @param {Object} payload - Payload object
 * @returns {string} JSON string
 */
function serializePayload(payload) {
  return JSON.stringify(payload)
}

/**
 * Encode payload for QR (base64 of JSON)
 * @param {Object} payload - Payload object
 * @returns {string} Base64-encoded payload
 */
function encodePayloadForQR(payload) {
  const json = serializePayload(payload)
  return btoa(json)
}

/**
 * Decode payload from QR (base64 to JSON)
 * @param {string} encoded - Base64-encoded payload
 * @returns {Object} Parsed payload object
 * @throws {Error} If parsing fails
 */
function decodePayloadFromQR(encoded) {
  try {
    const json = atob(encoded)
    return JSON.parse(json)
  } catch (e) {
    throw new Error("Invalid QR payload: " + e.message)
  }
}

/**
 * Validate payload structure
 * @param {Object} payload - Payload to validate
 * @throws {Error} If invalid
 */
function validatePayload(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Payload must be an object")
  }
  if (payload.v !== 1) {
    throw new Error("Unsupported payload version: " + payload.v)
  }
  if (payload.alg !== "AES-GCM") {
    throw new Error("Unsupported algorithm: " + payload.alg)
  }
  if (payload.kdf !== "PBKDF2") {
    throw new Error("Unsupported KDF: " + payload.kdf)
  }
  if (!payload.salt || !payload.iv || !payload.ct || !payload.iterations) {
    throw new Error("Missing required fields in payload")
  }
}
