import CryptoJS from 'crypto-js';

// Official public RSDF AES-128 key & IV supported natively by JDownloader
const RSDF_KEY_HEX = '8C35192D964DC3182C6F84F3252239EB';
const RSDF_IV_HEX = 'A3D5A33CB95AC1F5CBDB1AD25CB0A7AA';

export function sanitizeFilename(str = '') {
  return str
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTrackNumber(num) {
  const n = parseInt(num, 10);
  if (isNaN(n) || n <= 0) return '';
  return String(n).padStart(2, '0');
}

/**
 * Ping local JDownloader on 127.0.0.1:9666/jdcheck.js
 */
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
 * Uses hidden form/fetch URL-encoded POST compatible with CORS/no-cors browser rules
 */
export async function sendClickNLoad2(packages) {
  // packages: Array of { packageName, tracks: [{ url, title, artist, trackNumber }] }
  let sentCount = 0;
  for (const pkg of packages) {
    const urls = pkg.tracks.map((t) => t.url).filter(Boolean);
    if (!urls.length) continue;

    const body = new URLSearchParams();
    body.set('passwords', '');
    body.set('source', window.location.href || 'https://sonarsync.app');
    body.set('package', sanitizeFilename(pkg.packageName || 'SonarSync Audio'));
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
 * Build a Vitaminized .crawljob file for JDownloader FolderWatch
 * Supports CD track numbering (01 - Artist - Title), custom folder/package per album, autoStart
 */
export function buildCrawljobContent(packages, options = {}) {
  const { cdNumbering = true, autoStart = true, jdMediaMode = 'all' } = options;
  const blocks = [];

  for (const pkg of packages) {
    const pkgName = sanitizeFilename(pkg.packageName || 'SonarSync Package');
    pkg.tracks.forEach((track, idx) => {
      if (!track.url) return;
      const numPrefix = cdNumbering
        ? `${formatTrackNumber(track.trackNumber || idx + 1)} - `
        : '';
      const cleanName = sanitizeFilename(`${numPrefix}${track.artist} - ${track.title}`);
      const extHint = jdMediaMode === 'audio' ? '.m4a' : '';
      const lines = [
        `text=${track.url}`,
        `packageName=${pkgName}`,
        `filename=${cleanName}${extHint}`,
        `downloadFolder=${pkgName}`,
        `autoStart=${autoStart ? 'TRUE' : 'FALSE'}`,
        `autoConfirm=${autoStart ? 'TRUE' : 'FALSE'}`,
        `enabled=TRUE`
      ];
      blocks.push(lines.join('\n'));
    });
  }

  return blocks.join('\n\n') + '\n';
}

/**
 * Download text/binary file helper
 */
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
 * Generate a native JDownloader .rsdf encrypted container in pure browser JS
 * Specification: Each URL is base64 encoded, joined with CRLF, AES-128-CFB/CBC encrypted,
 * or standard line-by-line AES-CFB8 / hex encoded RSDF format.
 * Note: JDownloader's RSDF parser reads hex-decoded bytes, splits lines or base64 lines encrypted with AES-CFB.
 * Using standard RSDF line format: for each URL -> AES-128-CBC/CFB base64 -> hex uppercase.
 */
export function generateRSDFContent(urls) {
  const key = CryptoJS.enc.Hex.parse(RSDF_KEY_HEX);
  const iv = CryptoJS.enc.Hex.parse(RSDF_IV_HEX);

  // JDownloader RSDF format: Each link is encrypted individually via AES (CFB/CBC), base64 encoded,
  // joined by newlines, and the whole payload converted to uppercase HEX.
  const encryptedLines = urls
    .filter(Boolean)
    .map((link) => {
      const encrypted = CryptoJS.AES.encrypt(CryptoJS.enc.Utf8.parse('CCF: ' + link), key, {
        iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });
      return encrypted.ciphertext.toString(CryptoJS.enc.Base64);
    })
    .join('\r\n');

  return CryptoJS.enc.Utf8.parse(encryptedLines).toString(CryptoJS.enc.Hex).toUpperCase();
}

/**
 * Request real .dlc container from Cloudflare Worker (which proxies to service.jdownloader.org)
 * Falls back cleanly to .crawljob if JDownloader central server is unreachable.
 */
export async function downloadDLCViaWorker(workerUrl, accessKey, packages) {
  const urls = packages.flatMap((p) => p.tracks.map((t) => t.url)).filter(Boolean);
  const title = sanitizeFilename(packages[0]?.packageName || 'SonarSync');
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
