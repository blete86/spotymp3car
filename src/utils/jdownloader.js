import CryptoJS from 'crypto-js';

// Official public JDownloader RSDF AES-128 key & IV (RSDFDecrypter.java)
const RSDF_KEY_HEX = '8C35192D964DC3182C6F84F3252239EB';
const RSDF_IV_HEX = 'A3D5A33CB95AC1F5CBDB1AD25CB0A7AA';

/**
 * Clean package/file names removing emojis and reserved Windows/macOS path chars
 * so JDownloader FolderWatch never misparses package paths.
 */
export function sanitizeFilename(str = '') {
  return str
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTrackNumber(num) {
  const n = parseInt(num, 10);
  if (isNaN(n) || n <= 0) return '';
  return String(n).padStart(2, '0');
}

export async function checkJDownloaderLocal() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    await fetch('http://127.0.0.1:9666/jdcheck.js', {
      method: 'GET',
      mode: 'no-cors',
      signal: controller.signal
    });
    clearTimeout(timer);
    return true;
  } catch {
    return false;
  }
}

/**
 * Send package(s) directly to local JDownloader via Click'n'Load 2 (/flash/add)
 */
export async function sendClickNLoad2(packages) {
  let sentCount = 0;
  for (const pkg of packages) {
    const urls = pkg.tracks.map((t) => t.url).filter(Boolean);
    if (!urls.length) continue;

    const body = new URLSearchParams();
    body.set('passwords', '');
    body.set('source', window.location.href || 'https://sonarsync.app');
    body.set('package', sanitizeFilename(pkg.packageName || 'SonarSync Audio') || 'SonarSync Audio');
    body.set('urls', urls.join('\r\n'));

    await fetch('http://127.0.0.1:9666/flash/add', {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: body.toString()
    });
    sentCount += urls.length;
  }
  return sentCount;
}

/**
 * Build a JDownloader FolderWatch .crawljob file WITHOUT extensionless filename= overrides!
 * IMPORTANT FIX: Setting `filename=01 - Artist - Song` without extension caused JDownloader
 * to strip `.mp4`/`.m4a`/`.opus` from YouTube streams and classify every file as "Otros" (Other).
 * Omitting `filename=` and `downloadFolder=` lets JDownloader's YouTube plugin detect mp4/m4a/mp3 natively!
 */
export function buildCrawljobContent(packages, options = {}) {
  const { autoStart = true, numberedSubpackages = false } = options;
  const blocks = [];

  for (const pkg of packages) {
    const basePkg = sanitizeFilename(pkg.packageName || 'SonarSync Audio') || 'SonarSync Audio';
    pkg.tracks.forEach((track, idx) => {
      if (!track.url) return;
      const numPrefix = formatTrackNumber(track.trackNumber || idx + 1);
      const pkgTitle = numberedSubpackages
        ? sanitizeFilename(`${basePkg} - ${numPrefix} ${track.title}`)
        : basePkg;

      const lines = [
        `text=${track.url}`,
        `packageName=${pkgTitle}`,
        `autoStart=${autoStart ? 'TRUE' : 'FALSE'}`,
        `autoConfirm=${autoStart ? 'TRUE' : 'FALSE'}`,
        `deepAnalyseEnabled=TRUE`,
        `enabled=TRUE`
      ];
      blocks.push(lines.join('\r\n'));
    });
  }

  return blocks.join('\r\n\r\n') + '\r\n';
}

export function triggerDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Authentic AES-128-CFB8 (8-bit shift register) encryption matching JDownloader's RSDFDecrypter.java.
 * RSDF specification:
 *  1. Each URL is Base64-encoded individually and joined by CRLF (\r\n).
 *  2. Plaintext bytes are encrypted with 8-bit CFB using RSDF_KEY_HEX & RSDF_IV_HEX.
 *  3. Encrypted bytes are output as uppercase HEX string.
 */
function aes128EncryptBlock(block16Bytes, keyWordArray) {
  const wordArr = CryptoJS.lib.WordArray.create(block16Bytes, 16);
  const enc = CryptoJS.AES.encrypt(wordArr, keyWordArray, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.NoPadding
  });
  const hex = enc.ciphertext.toString(CryptoJS.enc.Hex);
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

export function generateRSDFContent(urls) {
  const validUrls = urls.filter(Boolean);
  const b64Lines = validUrls
    .map((u) => CryptoJS.enc.Utf8.parse(u).toString(CryptoJS.enc.Base64))
    .join('\r\n');

  const encoder = new TextEncoder();
  const plainBytes = encoder.encode(b64Lines);
  const keyWA = CryptoJS.enc.Hex.parse(RSDF_KEY_HEX);
  const shiftReg = hexToBytes(RSDF_IV_HEX); // 16-byte shift register
  const cipherBytes = new Uint8Array(plainBytes.length);

  for (let i = 0; i < plainBytes.length; i++) {
    const keystream = aes128EncryptBlock(shiftReg, keyWA);
    const cByte = plainBytes[i] ^ keystream[0];
    cipherBytes[i] = cByte;
    // Shift left by 1 byte and append ciphertext byte
    for (let j = 0; j < 15; j++) {
      shiftReg[j] = shiftReg[j + 1];
    }
    shiftReg[15] = cByte;
  }

  let hexOut = '';
  for (let i = 0; i < cipherBytes.length; i++) {
    hexOut += cipherBytes[i].toString(16).padStart(2, '0').toUpperCase();
  }
  return hexOut;
}

export async function downloadDLCViaWorker(workerUrl, accessKey, packages) {
  const urls = packages.flatMap((p) => p.tracks.map((t) => t.url)).filter(Boolean);
  const title = sanitizeFilename(packages[0]?.packageName || 'SonarSync') || 'SonarSync';
  const res = await fetch(`${workerUrl.replace(/\/+$/, '')}/api/dlc`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sonar-Key': accessKey
    },
    body: JSON.stringify({ urls, title })
  });
  const data = await res.json();
  if (!res.ok || !data.dlc) {
    throw new Error(data.error || 'No se pudo generar el contenedor DLC');
  }
  triggerDownload(data.dlc, `${title}.dlc`, 'application/octet-stream');
}
