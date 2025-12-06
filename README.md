🔐 QR-Encrypted Message — Client-Side Cryptography Demo

A secure, browser-based encryption system using AES-256-GCM + PBKDF2 and QR code sharing

📌 Overview

This project is a client-side cryptographic application that allows users to:

Encrypt a secret message using a passphrase-derived AES-256-GCM key

Convert the encrypted payload into a QR code for easy sharing

Allow recipients to scan, upload, or paste the QR payload

Decrypt the message locally, without any server involvement

Everything happens inside the browser, ensuring full privacy — no data is sent to any backend.

This project is designed for classroom demonstrations, cryptography learning, and secure offline message exchange.

🔥 Features
✅ AES-256-GCM Encryption

Uses Web Crypto API

Passphrase is converted to a key using PBKDF2 + SHA-256

Generates:

Random salt

Random IV/nonce

Encrypted ciphertext

✅ QR Code Generation

Encrypted payload is Base64-encoded

Converted into a QR image

Can be downloaded as PNG

Can be scanned later for decryption

✅ Decryption

Load QR via:

📷 Camera scan

📸 Uploading a QR image

📋 Pasting encoded payload

Enter passphrase to reveal original plaintext

✅ Security

Passphrase never stored in QR

Payload contains only:

salt

iv

ciphertext

iterations

algorithm metadata

AES-GCM authentication prevents tampering

✅ UI/UX

Clean, dark-themed interface

Real-time encryption details

Toast notifications

Copy-to-clipboard support

🧠 How It Works (High-level Flow)
1️⃣ User writes a secret message

→ Example: “Meet at 5 PM near the library.”

2️⃣ User enters a passphrase

→ e.g., MyStrongPass123!

3️⃣ Key Derivation

PBKDF2(passphrase, salt, iterations) → AES-256-GCM key

4️⃣ Encryption

AES-GCM(message, key, iv) → ciphertext

5️⃣ Payload Created
{
  "v": 1,
  "alg": "AES-GCM",
  "kdf": "PBKDF2",
  "iterations": 150000,
  "salt": "base64...",
  "iv": "base64...",
  "ct": "base64..."
}

6️⃣ Payload Encoded Into QR

→ Base64(JSON payload) → QR code

7️⃣ Recipient scans/uploads/pastes QR

→ Provides same passphrase → Decrypts successfully

🛠️ Technologies Used
Frontend

HTML

CSS

Vanilla JavaScript

Cryptography

Web Crypto API

PBKDF2 (HMAC-SHA256)

AES-256-GCM

QR Handling

qrcode.js for client-side generation

jsQR for scanning images

Custom fallback methods

No backend. 100% client-side.

📂 Project Structure
qr-encrypted-message/
│── index.html
│── styles.css
│── app.js
│── crypto.js
│── qr-handler.js
│── scanner.js
│── package.json
│── samples/
│     └── sample1.json
└── README.md

🚀 Getting Started
1️⃣ Clone Repository
git clone https://github.com/abhishek-soundar/qr-encrypted-message.git

2️⃣ Open the project
cd qr-encrypted-message

3️⃣ Run using Vite (Recommended)
npm install
npm run dev

4️⃣ Open the app

Navigate to:

http://localhost:5173/

📸 Screenshots (Add Your Own)

You can drag & drop screenshots here later such as:

Encryption screen

QR preview

Decryption panel

Camera scanner

🔒 Security Notes

Passphrase is never stored or transmitted

All encryption happens inside the browser

AES-GCM prevents tampering

For production use, consider:

Stronger KDF (Argon2)

Authentication / login

Encrypted message expiry

Secure storage

📘 Educational Use

This project is ideal for:

Demonstrating modern symmetric encryption

Teaching key derivation & secure parameters

Showing offline QR-based secure message sharing

🧩 Future Enhancements

Password strength meter

RSA encryption mode

Shareable encrypted files

Multi-device pairing

PWA version (installable app)

👨‍💻 Author

Abhishek S
Computer Science & Engineering
BMS Institute of Technology and Management
