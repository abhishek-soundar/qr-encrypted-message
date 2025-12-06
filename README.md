# QR-Encrypted Message v0 — Educational Cryptography Demo

A classroom-friendly demonstration of **end-to-end symmetric encryption** combined with **QR code encoding**. This v0 showcases how to securely share secrets using only client-side Web Crypto APIs.

## Features

✅ **Full Encryption Workflow**: Message → PBKDF2 Key Derivation → AES-256-GCM Encryption → QR Code  
✅ **Multiple Decryption Methods**: Live camera scanning, file upload, or manual payload paste  
✅ **Educational UI**: Shows salt, IV, ciphertext, iterations, and payload JSON in detail panels  
✅ **No Server Required**: Everything runs in the browser; no data leaves your machine  
✅ **Web Crypto API**: Uses SubtleCrypto for all cryptographic operations  
✅ **Offline-Ready**: Works completely offline after initial page load  
✅ **Mobile-Friendly**: Responsive design with camera scanner support

## Quick Start

### 1. Open in Browser
Simply open `index.html` in a modern browser (Chrome, Firefox, Edge, Safari 11+).

\`\`\`bash
# Serve locally (if needed)
python3 -m http.server 8000
# Then visit http://localhost:8000
\`\`\`

### 2. Create an Encrypted Message
1. Enter your secret message in the **Create & Encrypt** panel
2. Choose a strong passphrase (12+ characters recommended)
3. Click **Encrypt & Generate QR**
4. A QR code is generated and displayed
5. Download the QR image or copy the payload JSON

### 3. Decrypt a Message
Choose one of three methods:

**Method A: Camera Scan**
- Click **Start Camera** in the **Receive & Decrypt** panel
- Point your camera at the QR code
- The payload is automatically loaded

**Method B: Upload Image**
- Upload a PNG/JPG image containing a QR code
- The payload is decoded

**Method C: Paste Payload**
- Paste the base64-encoded JSON payload
- Click **Parse Payload**

Then:
4. Enter the passphrase used during encryption
5. Click **Decrypt Message**
6. See the plaintext revealed!

## File Structure

\`\`\`
qr-encrypted-message-v0/
├── index.html           # Main UI (HTML5 semantic markup)
├── styles.css           # Styling (Tailwind-inspired CSS)
├── crypto.js            # Web Crypto API helpers
│   ├── generateSalt()
│   ├── deriveKeyFromPassphrase()
│   ├── encryptMessage()
│   ├── decryptMessage()
│   └── Payload pack/unpack utilities
├── qr-handler.js        # QR generation & image handling
│   ├── generateQRCode()
│   ├── downloadQRAsImage()
│   └── copyToClipboard()
├── scanner.js           # Camera & file scanning
│   ├── startCameraScanner()
│   ├── scanQRFromFile()
│   └── jsQR integration
├── app.js               # Main app logic & event handlers
├── README.md            # This file
└── samples/             # Example payloads
    └── sample1.json
\`\`\`

## Cryptographic Details

### Key Derivation
- **Algorithm**: PBKDF2 with SHA-256
- **Salt Length**: 16 bytes (128 bits), randomly generated per encryption
- **Iterations**: Default 150,000 (adjustable; aim for <2s on your machine)
- **Derived Key Length**: 256 bits (for AES-256)

### Encryption
- **Cipher**: AES-256-GCM
- **IV/Nonce**: 12 bytes (128 bits), randomly generated per encryption
- **Authentication**: GCM mode provides authentication tags; tampering is detected

### Encoding
- **Salt**: Base64-encoded 16-byte random value
- **IV**: Base64-encoded 12-byte random value
- **Ciphertext**: Base64-encoded encrypted data + authentication tag
- **Payload JSON**: `{ v:1, alg:"AES-GCM", kdf:"PBKDF2", iterations, salt, iv, ct, meta }`
- **QR Data**: Base64-encoded JSON payload (fits easily in a QR code)

## Demo Script (30–90 seconds)

**Narrator**: "Today we'll demonstrate symmetric encryption and secure key sharing via QR codes."

### Step 1: Show Encryption
1. Type: `"Meet at 5pm. Bring the encrypted files."`
2. Passphrase: `"DemoSecret2025!"`
3. Click **Encrypt & Generate QR**
   - *Explain*: "PBKDF2 just derived a 256-bit key from your passphrase in milliseconds. AES-256-GCM encrypted the message. A QR code now contains the encrypted data."

### Step 2: Inspect QR Payload
1. Click **Show Details**
   - *Explain*: "Notice the salt, IV, and ciphertext are all different. The salt and IV ensure the same message encrypted twice produces different ciphertexts (good for security!)."
   - *Highlight*: "The QR contains encrypted data only. Your passphrase was never stored anywhere."

### Step 3: Show Decryption
1. Click **Start Camera** or **Upload Image** with the displayed QR
2. Enter the correct passphrase
3. Click **Decrypt Message**
   - *Explain*: "The exact same message appears. AES-GCM verified the ciphertext wasn't tampered with."

### Step 4: Show Failure Case
1. Try decrypting with a wrong passphrase
   - *Explain*: "Decryption failed because the derived key is different. We also tried with the wrong passphrase intentionally to show that tampering is caught."

**Conclude**: "This is how modern secure messaging works: shared keys derived from passphrases, authenticated encryption, and portable encoding via QR. Production systems add Argon2 for tougher key derivation and server-side protections."

## Security Notes & Limitations

### v0 Demo Considerations
- **PBKDF2 is acceptable for demo** but Argon2 is better for production (resistant to GPU/ASIC attacks)
- **Web Crypto API is secure** for client-side crypto, but environment matters
- **No passphrase hashing storage** — don't rely on QR codes alone for sensitive data in production
- **No rate limiting** on brute-force attempts; production should rate-limit decryption attempts

### Production Recommendations
1. **Use Argon2** instead of PBKDF2 for key derivation
2. **Implement secure passphrase input** (secure keyboards, timeout after inactivity)
3. **Server-side protections**: Rate-limit login attempts, use TLS, implement 2FA
4. **Never log or persist passphrases** in localStorage or cookies
5. **Consider time-expiring payloads** (include expiration in JSON, verify during decryption)
6. **Rotate keys regularly** in multi-user scenarios
7. **Warn users about passphrase reuse** across systems

### Passphrase Strength
- ❌ Weak: `"password"`, `"123456"`, `"qwerty"`
- ⚠️ Fair: `"SecureKey2024"` (14 characters)
- ✅ Strong: `"Tr0pic@lSunset#Encryption2025!"` (32 characters, mixed case, numbers, symbols)

Use a passphrase you can remember but others can't guess. Longer is better!

## Testing & Validation

### Manual Test Cases

**Test 1: Basic Encryption/Decryption**
\`\`\`
Message: "Hello, World!"
Passphrase: "TestPass123"
Expected: Decryption with same passphrase succeeds
\`\`\`

**Test 2: Nondeterminism**
\`\`\`
Encrypt "Hello" twice with same passphrase
Expected: Ciphertexts are different (different salt & IV each time)
Result: Both decrypt to "Hello" with the same passphrase
\`\`\`

**Test 3: Wrong Passphrase**
\`\`\`
Encrypt with "Passphrase1"
Try decrypt with "Passphrase2"
Expected: Decryption fails with error message
\`\`\`

**Test 4: Corrupted QR**
\`\`\`
Manually edit a base64-encoded payload (corrupt 1-2 characters)
Try to decrypt
Expected: Decryption fails
\`\`\`

**Test 5: Mobile Scanning**
\`\`\`
Generate QR on desktop
Scan with mobile camera
Expected: QR decodes, decrypt works on mobile
\`\`\`

**Test 6: Export/Import**
\`\`\`
Encrypt message
Export payload JSON
Import JSON file
Decrypt with same passphrase
Expected: Success
\`\`\`

## Performance

### Timing Expectations (on typical 2021+ laptop)
- **Encryption (150k iterations)**: 100–300ms
- **Decryption (150k iterations)**: 100–300ms
- **QR Generation**: <50ms
- **QR Scanning (camera)**: Real-time, ~30fps

If encryption/decryption takes >2 seconds on your machine, reduce iterations to 50,000 or lower.

## Browser Compatibility

✅ **Desktop**: Chrome 63+, Firefox 57+, Safari 11+, Edge 79+  
✅ **Mobile**: Chrome Android, Firefox Android, Safari iOS 11+, Samsung Internet  

Requirements:
- **Web Crypto API** (SubtleCrypto)
- **File API** (for upload)
- **Canvas API** (for QR generation)
- **getUserMedia API** (for camera scanning, optional)

## Libraries Used

- **qrcode.js** (v1.5.3): QR code generation — https://davidshimjs.github.io/qrcodejs/
- **jsQR** (v1.4.0): QR code scanning/decoding — https://github.com/codemasher/jsQR

## Advanced: Adding Expiration Timestamps

To make messages self-destruct after a time window:

1. In `createPayload()`, add:
   \`\`\`javascript
   meta: {
     createdAt: new Date().toISOString(),
     expiresAt: new Date(Date.now() + 3600000).toISOString() // 1 hour
   }
   \`\`\`

2. In `decryptMessage()`, validate:
   \`\`\`javascript
   if (payload.meta.expiresAt && new Date() > new Date(payload.meta.expiresAt)) {
     throw new Error('Message expired');
   }
   \`\`\`

## Contributing & Forking

This is a classroom demo meant for education. Feel free to:
- Fork and modify for your course
- Add features (e.g., Argon2, server backend, user management)
- Improve UI/UX
- Port to React/Vue/etc.

## License

Public domain / MIT (use freely for educational purposes).

## FAQ

**Q: Is this production-ready?**  
A: No, it's a v0 educational demo. For production, use established libraries and follow OWASP guidelines.

**Q: Can I use this for real sensitive data?**  
A: Not recommended. This is for learning. Use industry-standard tools (Signal, WhatsApp, etc.) for real secrets.

**Q: What if I forget the passphrase?**  
A: It's gone. No recovery. That's by design (only the holder of the passphrase can decrypt).

**Q: Can the QR be intercepted?**  
A: The QR contains only encrypted data. Without the passphrase, it's useless.

**Q: Why not just encrypt and email the message?**  
A: QR codes are portable, shareable, and easy to scan. Great for demos and offline handoffs!

## Authors & Credits

Built for cryptography education with ❤️ by security students everywhere.

Inspired by:
- Web Crypto API docs: https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API
- OWASP Cryptographic Storage: https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html
- Latacora's crypto guidance: https://latacora.micro.blog/2018/04/03/cryptographic-right-answers.html

---

**Last Updated**: December 2025  
**Version**: v0.1 (Demo / Educational Use Only)
