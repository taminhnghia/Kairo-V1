const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeImage, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const path = require('node:path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const KAIRO_PORT = Number(process.env.KAIRO_PORT || 3000);
const KAIRO_DEV_URL = process.env.KAIRO_URL || `http://127.0.0.1:${KAIRO_PORT}`;
// Live OTA UI hosted on Vercel (auto-deploys on every GitHub push -> zero reinstall needed!)
const KAIRO_LIVE_URL = (process.env.KAIRO_LIVE_URL || 'https://kairo-v1.vercel.app').replace(/\/+$/, '');
const GITHUB_RELEASES_API = 'https://api.github.com/repos/taminhnghia/Kairo-V1/releases/latest';
const KAIRO_OFFLINE_PORT = 45921;
const ROOT_DIR = path.resolve(__dirname, '..');

// Multi-Account Workspace Cookie Containers (isolated cookies, logins & localStorage per workspace)
const WORKSPACE_PARTITIONS = [
  'persist:kairo',
  'persist:kairo-personal',
  'persist:kairo-work',
  'persist:kairo-research',
];

if (process.platform === 'win32') {
  app.setAppUserModelId('com.kairo.browser');
}

// Prevent Google BotGuard from flagging Electron as automation-controlled
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');

// Kairo Turbo Engine: HTTP/3 QUIC, GPU Rasterization, Zero-Copy, BackForwardCache, Parallel Downloads & 512MB Cache
app.commandLine.appendSwitch('enable-quic');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-features', 'ParallelDownloading,BackForwardCache');
app.commandLine.appendSwitch('disk-cache-size', String(512 * 1024 * 1024));

// Build Chrome User-Agent matching the EXACT underlying Chromium version (zero Sec-CH-UA version mismatch!)
const CHROME_VERSION = process.versions.chrome || '130.0.6723.118';
const CHROME_MAJOR = CHROME_VERSION.split('.')[0];
const CHROME_UA =
  process.platform === 'darwin'
    ? `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_VERSION} Safari/537.36`
    : `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_VERSION} Safari/537.36`;

// Strip Electron/kairo tokens globally across all webContents, webviews, and subrequests
app.userAgentFallback = CHROME_UA;

const AUTH_BYPASS_HOSTS = new Set([
  'accounts.google.com',
  'accounts.youtube.com',
  'myaccount.google.com',
  'gds.google.com',
  'consent.google.com',
  'consent.youtube.com',
  'ogs.google.com',
  'apis.google.com',
  'ssl.gstatic.com',
  'www.gstatic.com',
  'recaptcha.net',
  'google.com',
  'auth.openai.com',
  'auth0.openai.com',
  'chatgpt.com',
  'openai.com',
  'oaiusercontent.com',
  'challenges.cloudflare.com',
  'facebook.com',
  'fbcdn.net',
  'fbsbx.com',
  'messenger.com',
  'zalo.me',
  'chat.zalo.me',
  'id.zalo.me',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'login.live.com',
  'kairo-v1.vercel.app',
]);

// O(1) Set-based Chromium network-level Ad & Tracker blocklist
const AD_TRACKER_SET = new Set([
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'pagead2.googlesyndication.com',
  'adservice.google.com',
  'google-analytics.com',
  'googletagmanager.com',
  'taboola.com',
  'outbrain.com',
  'mgid.com',
  'criteo.com',
  'criteo.net',
  'adnxs.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'amazon-adsystem.com',
  'hotjar.com',
  'scorecardresearch.com',
  'quantserve.com',
  'admicro.vn',
  'ambientplatform.vn',
  'ants.vn',
  'eclick.vn',
  'blueseed.tv',
  'novanet.vn',
  'adtimaserver.vn',
  'adtima.vn',
  'adx.vn',
  'yomedia.vn',
  'ureach.vn',
  'novaon.vn',
  'autoads.asia',
  'mediavoice.vn',
  'adbro.me',
  'polyad.net',
  'ads.tiktok.com',
  'analytics.tiktok.com',
  'ads-twitter.com',
  'pixel.facebook.com',
  'an.facebook.com',
  'mc.yandex.ru',
  'clarity.ms',
  'mixpanel.com',
  'segment.io',
  'branch.io',
  'appsflyer.com',
  'revcontent.com',
  'zergnet.com',
  'bidswitch.net',
  'casalemedia.com',
  'smartadserver.com',
  'teads.tv',
  'sharethrough.com',
  '33across.com',
  'indexww.com',
  'lijit.com',
  'yieldmo.com',
  'fundingchoicesmessages.google.com',
  'cdn.cookielaw.org',
  'bat.bing.com',
  'snap.licdn.com',
  'ct.pinterest.com',
  'tr.snapchat.com',
  'imasdk.googleapis.com',
]);

const STRICT_EXTRA_SET = new Set([
  'sentry.io',
  'fullstory.com',
  'logrocket.com',
  'datadoghq.com',
  'newrelic.com',
  'bugsnag.com',
  'intercom.io',
  'onesignal.com',
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

// Unregister any PWA Service Worker inside local packaged Electron app to avoid redundant cache I/O on startup
const NOOP_SW_JS = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.registration.unregister()));
`;

let mainWindow = null;
let serverProcess = null;
let embeddedServer = null;
let embeddedFallbackUrl = null;
let activeUiMode = 'local-dev';
let currentAdBlockLevel = 'standard';
let sessionBlockedCount = 0;
let pendingBlockedDelta = 0;
let adFlushTimer = null;
let updateDownloadedReady = false;
let latestReleaseFallbackUrl = null;

// Active Chromium DownloadItems keyed by download ID
const activeDownloads = new Map();
// Session -> Partition name map so popups preserve their exact workspace cookie container
const sessionPartitionMap = new WeakMap();

function sendToMain(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function flushBlockedCounter() {
  adFlushTimer = null;
  if (pendingBlockedDelta <= 0) return;
  const delta = pendingBlockedDelta;
  pendingBlockedDelta = 0;
  sendToMain('kairo:ad-blocked', {
    count: sessionBlockedCount,
    delta,
  });
}

function resolveWorkspacePartition(workspaceId, isIncognito) {
  if (isIncognito) return 'kairo-incognito';
  if (workspaceId === 'work') return 'persist:kairo-work';
  if (workspaceId === 'research') return 'persist:kairo-research';
  if (workspaceId === 'personal') return 'persist:kairo-personal';
  return 'persist:kairo-personal';
}

function hostMatchesSet(host, set) {
  if (set.has(host)) return true;
  let dot = host.indexOf('.');
  while (dot !== -1) {
    const parent = host.slice(dot + 1);
    if (set.has(parent)) return true;
    dot = host.indexOf('.', dot + 1);
  }
  return false;
}

function extractHostFast(urlString) {
  if (!urlString) return '';
  const start = urlString.indexOf('://');
  if (start === -1) return '';
  const hostStart = start + 3;
  let hostEnd = urlString.indexOf('/', hostStart);
  if (hostEnd === -1) hostEnd = urlString.length;
  const colonIdx = urlString.indexOf(':', hostStart);
  if (colonIdx !== -1 && colonIdx < hostEnd) hostEnd = colonIdx;
  return urlString.slice(hostStart, hostEnd).toLowerCase();
}

function isUrlBlockedByAdShield(urlString, referrer) {
  if (currentAdBlockLevel === 'off') return false;
  try {
    const host = extractHostFast(urlString);
    if (!host || host === '127.0.0.1' || host === 'localhost') return false;
    // Never block security/BotGuard/reCAPTCHA scripts during Google / YouTube / ChatGPT / Facebook auth
    if (hostMatchesSet(host, AUTH_BYPASS_HOSTS)) return false;
    if (referrer) {
      const refHost = extractHostFast(referrer);
      if (
        refHost === 'accounts.google.com' ||
        refHost === 'accounts.youtube.com' ||
        refHost === 'myaccount.google.com' ||
        refHost === 'gds.google.com'
      ) {
        return false;
      }
    }
    if (hostMatchesSet(host, AD_TRACKER_SET)) return true;
    if (currentAdBlockLevel === 'strict' && hostMatchesSet(host, STRICT_EXTRA_SET)) return true;
    return false;
  } catch {
    return false;
  }
}

function attachDownloadManager(ses) {
  if (ses.__kairoDownloadsAttached) return;
  ses.__kairoDownloadsAttached = true;

  ses.on('will-download', (_event, item) => {
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const startTimeMs = Date.now();
    activeDownloads.set(id, item);

    const buildPayload = (stateOverride) => ({
      id,
      filename: item.getFilename(),
      url: item.getURL(),
      savePath: item.getSavePath() || '',
      receivedBytes: item.getReceivedBytes(),
      totalBytes: item.getTotalBytes(),
      state: stateOverride || (item.isPaused() ? 'paused' : item.getState()),
      startTimeMs,
    });

    sendToMain('kairo:download-updated', buildPayload('progressing'));

    let lastEmit = 0;
    item.on('updated', (_e, state) => {
      const now = Date.now();
      if (now - lastEmit < 220 && state === 'progressing') return;
      lastEmit = now;
      sendToMain('kairo:download-updated', buildPayload(state));
    });

    item.once('done', (_e, state) => {
      sendToMain('kairo:download-updated', buildPayload(state));
      activeDownloads.delete(id);
    });
  });
}

function configureSession(ses, partitionName) {
  if (partitionName) {
    sessionPartitionMap.set(ses, partitionName);
  }
  ses.setUserAgent(CHROME_UA);
  attachDownloadManager(ses);

  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    if (details.resourceType === 'mainFrame') {
      callback({ cancel: false });
      return;
    }
    // Always drop invisible telemetry pings & CSP reports for instant page responsiveness
    if (
      currentAdBlockLevel !== 'off' &&
      (details.resourceType === 'ping' || details.resourceType === 'cspReport') &&
      !details.url.includes('accounts.google.com')
    ) {
      sessionBlockedCount += 1;
      pendingBlockedDelta += 1;
      if (!adFlushTimer) {
        adFlushTimer = setTimeout(flushBlockedCounter, 750);
      }
      callback({ cancel: true });
      return;
    }
    if (isUrlBlockedByAdShield(details.url, details.referrer)) {
      sessionBlockedCount += 1;
      pendingBlockedDelta += 1;
      if (!adFlushTimer) {
        adFlushTimer = setTimeout(flushBlockedCounter, 750);
      }
      callback({ cancel: true });
      return;
    }
    callback({ cancel: false });
  });

  // Sanitize Client Hints (Sec-CH-UA) so Google never sees Electron brand or mismatched Chromium version
  const cleanBrandHeader = `"Chromium";v="${CHROME_MAJOR}", "Google Chrome";v="${CHROME_MAJOR}", "Not?A_Brand";v="99"`;
  const cleanFullVersionHeader = `"Chromium";v="${CHROME_VERSION}", "Google Chrome";v="${CHROME_VERSION}", "Not?A_Brand";v="99.0.0.0"`;

  ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const headers = { ...details.requestHeaders };
    headers['User-Agent'] = CHROME_UA;
    for (const key of Object.keys(headers)) {
      const lower = key.toLowerCase();
      if (lower === 'sec-ch-ua') {
        headers[key] = cleanBrandHeader;
      } else if (lower === 'sec-ch-ua-full-version-list') {
        headers[key] = cleanFullVersionHeader;
      } else if (lower === 'x-requested-with') {
        delete headers[key];
      }
    }
    callback({ requestHeaders: headers });
  });
}

async function clearStaleGoogleRejectionCookies(ses) {
  try {
    const googleCookies = await ses.cookies.get({ domain: 'google.com' });
    const isSignedIn = googleCookies.some(
      (c) => c.name === 'SID' || c.name === '__Secure-1PSID' || c.name === '__Secure-3PSID'
    );
    if (isSignedIn) return;
    const accountCookies = await ses.cookies.get({ domain: 'accounts.google.com' });
    for (const cookie of accountCookies) {
      const protocol = cookie.secure ? 'https://' : 'http://';
      const domain = cookie.domain.startsWith('.') ? cookie.domain.slice(1) : cookie.domain;
      await ses.cookies.remove(`${protocol}${domain}${cookie.path || '/'}`, cookie.name).catch(() => {});
    }
  } catch {
    // ignore cookie cleanup errors
  }
}

function checkServerReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(700, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function checkRemoteLiveReady(url, timeoutMs = 2400) {
  return new Promise((resolve) => {
    try {
      const client = url.startsWith('https://') ? https : http;
      const req = client.get(
        url,
        {
          headers: {
            'User-Agent': CHROME_UA,
            'Cache-Control': 'no-cache',
          },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode >= 200 && res.statusCode < 400);
        }
      );
      req.on('error', () => resolve(false));
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        resolve(false);
      });
    } catch {
      resolve(false);
    }
  });
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function fetchLatestGitHubRelease() {
  return new Promise((resolve) => {
    const req = https.get(
      GITHUB_RELEASES_API,
      {
        headers: {
          'User-Agent': 'Kairo-Browser-Updater',
          Accept: 'application/vnd.github+json',
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          resolve(null);
          return;
        }
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            resolve({
              version: String(data.tag_name || '').replace(/^v/i, ''),
              releaseUrl: data.html_url || 'https://github.com/taminhnghia/Kairo-V1/releases',
            });
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.setTimeout(4000, () => {
      req.destroy();
      resolve(null);
    });
  });
}

function setupAutoUpdater() {
  if (!autoUpdater || !app.isPackaged) return;
  try {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('update-available', (info) => {
      sendToMain('kairo:update-status', {
        status: 'available',
        version: info?.version || '',
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      sendToMain('kairo:update-status', {
        status: 'downloading',
        percent: Math.round(progress?.percent || 0),
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      updateDownloadedReady = true;
      sendToMain('kairo:update-status', {
        status: 'downloaded',
        version: info?.version || '',
      });
    });

    autoUpdater.on('error', () => {
      // Silent fallback to GitHub release API check when unsigned or no latest.yml exists
    });
  } catch {
    // ignore autoUpdater initialization errors
  }
}

async function runUpdateCheck() {
  const currentVersion = app.getVersion();
  if (autoUpdater && app.isPackaged) {
    try {
      const res = await autoUpdater.checkForUpdates();
      if (res && res.updateInfo && compareSemver(res.updateInfo.version, currentVersion) > 0) {
        return { ok: true, status: 'available', version: res.updateInfo.version };
      }
    } catch {
      // fall through to GitHub Releases API check
    }
  }

  const latest = await fetchLatestGitHubRelease();
  if (latest && latest.version && compareSemver(latest.version, currentVersion) > 0) {
    latestReleaseFallbackUrl = latest.releaseUrl;
    sendToMain('kairo:update-status', {
      status: 'release-available',
      version: latest.version,
      releaseUrl: latest.releaseUrl,
    });
    return { ok: true, status: 'release-available', version: latest.version, releaseUrl: latest.releaseUrl };
  }

  return { ok: true, status: 'up-to-date', version: currentVersion };
}

// Fast in-memory cached static server for offline packaged fallback (fixed port keeps localStorage persistent!)
function startEmbeddedDistServer(distDir) {
  if (embeddedFallbackUrl) return Promise.resolve(embeddedFallbackUrl);
  const fileCache = new Map();

  function readCachedFile(filePath) {
    let entry = fileCache.get(filePath);
    if (!entry) {
      const buf = fs.readFileSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      entry = {
        buf,
        mime: MIME_TYPES[ext] || 'application/octet-stream',
        immutable: filePath.includes(`${path.sep}assets${path.sep}`),
      };
      fileCache.set(filePath, entry);
    }
    return entry;
  }

  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

      if (urlPath === '/sw.js' || urlPath === '/registerSW.js') {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(urlPath === '/sw.js' ? NOOP_SW_JS : '');
        return;
      }

      const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let target = path.join(distDir, safeRel === '/' ? 'index.html' : safeRel);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        target = path.join(distDir, 'index.html');
      }

      try {
        const file = readCachedFile(target);
        res.writeHead(200, {
          'Content-Type': file.mime,
          'Content-Length': file.buf.length,
          'Cache-Control': file.immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
        });
        res.end(file.buf);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });

    const onListen = () => {
      const addr = srv.address();
      embeddedServer = srv;
      embeddedFallbackUrl = `http://127.0.0.1:${addr.port}`;
      resolve(embeddedFallbackUrl);
    };

    srv.once('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        srv.listen(0, '127.0.0.1', onListen);
      } else {
        reject(err);
      }
    });
    srv.listen(KAIRO_OFFLINE_PORT, '127.0.0.1', onListen);
  });
}

async function resolveStartUrl() {
  // 1. Packaged .exe / .dmg mode: prefer Live GitHub/Vercel OTA UI so every GitHub push updates automatically!
  const bundledDist = path.join(__dirname, 'dist');
  if (app.isPackaged) {
    if (process.env.KAIRO_OFFLINE_ONLY !== '1' && (await checkRemoteLiveReady(KAIRO_LIVE_URL))) {
      activeUiMode = 'live-ota';
      return KAIRO_LIVE_URL;
    }
    if (fs.existsSync(path.join(bundledDist, 'index.html'))) {
      activeUiMode = 'local-offline';
      return startEmbeddedDistServer(bundledDist);
    }
    activeUiMode = 'live-ota';
    return KAIRO_LIVE_URL;
  }

  // 2. Development mode: connect to running local Kairo server or spawn it
  if (await checkServerReady(KAIRO_DEV_URL)) {
    activeUiMode = 'local-dev';
    return KAIRO_DEV_URL;
  }

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const scriptName = process.env.KAIRO_PROD === '1' ? 'start' : 'dev';

  serverProcess = spawn(npmCmd, ['run', scriptName], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      PORT: String(KAIRO_PORT),
      NODE_ENV: process.env.KAIRO_PROD === '1' ? 'production' : 'development',
    },
    stdio: 'pipe',
  });

  serverProcess.on('error', (err) => {
    console.error('[Kairo Desktop] Failed to start local engine:', err.message);
  });

  for (let i = 0; i < 40; i += 1) {
    if (await checkServerReady(KAIRO_DEV_URL)) {
      activeUiMode = 'local-dev';
      return KAIRO_DEV_URL;
    }
    await new Promise((r) => setTimeout(r, 350));
  }

  const rootDist = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(path.join(rootDist, 'index.html'))) {
    activeUiMode = 'local-offline';
    return startEmbeddedDistServer(rootDist);
  }
  return KAIRO_DEV_URL;
}

function isAllowedHostShellUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const liveOrigin = new URL(KAIRO_LIVE_URL).origin;
    return (
      parsed.origin === liveOrigin ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost'
    );
  } catch {
    return false;
  }
}

function createMainWindow(startUrl) {
  const winIconPath = path.join(__dirname, 'icon.ico');
  const pngIconPath = path.join(__dirname, 'icon.png');
  const iconPath =
    process.platform === 'win32' && fs.existsSync(winIconPath) ? winIconPath : pngIconPath;

  const isMac = process.platform === 'darwin';
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: 'Kairo Browser',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#0B1120',
    // Frameless Chrome/Arc-style unified titlebar!
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    trafficLightPosition: isMac ? { x: 14, y: 12 } : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.on('maximize', () => sendToMain('kairo:window-maximized', true));
  mainWindow.on('unmaximize', () => sendToMain('kairo:window-maximized', false));

  // Keep the privileged host window locked strictly to Kairo's own UI origin
  mainWindow.webContents.on('will-navigate', (event, navUrl) => {
    if (!isAllowedHostShellUrl(navUrl)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(navUrl)) {
        sendToMain('kairo:open-tab', navUrl);
      }
    }
  });

  // Seamless automatic fallback to bundled offline UI if Live OTA host fails to load
  mainWindow.webContents.on('did-fail-load', async (_e, errorCode, _desc, validatedUrl, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedUrl && validatedUrl.startsWith(KAIRO_LIVE_URL)) {
      const bundledDist = path.join(__dirname, 'dist');
      if (fs.existsSync(path.join(bundledDist, 'index.html'))) {
        try {
          activeUiMode = 'local-offline';
          const fallbackUrl = await startEmbeddedDistServer(bundledDist);
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.loadURL(fallbackUrl);
          }
        } catch {
          // ignore
        }
      }
    }
  });

  mainWindow.webContents.setUserAgent(CHROME_UA);
  mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function isOAuthOrPopupUrl(rawUrl) {
  if (!rawUrl || rawUrl === 'about:blank') return true;
  return /accounts\.google\.com|accounts\.youtube\.com|auth\.openai\.com|auth0\.openai\.com|chatgpt\.com\/api\/auth|openai\.com\/auth|appleid\.apple\.com|facebook\.com\/.*(oauth|login|dialog|sharer)|id\.zalo\.me|login\.microsoftonline\.com|login\.live\.com|github\.com\/login|\/oauth|\/gsi\/|signin|authorize/i.test(
    rawUrl
  );
}

// Intercept every <webview> and OAuth popup created inside Kairo
app.on('web-contents-created', (_event, contents) => {
  const type = contents.getType();
  if (type === 'webview' || type === 'window') {
    contents.setUserAgent(CHROME_UA);
  }

  if (type === 'webview') {
    const partition =
      sessionPartitionMap.get(contents.session) ||
      (contents.session === session.fromPartition('kairo-incognito')
        ? 'kairo-incognito'
        : 'persist:kairo-personal');

    contents.setWindowOpenHandler(({ url, disposition }) => {
      // Allow OAuth popups (including about:blank -> Google/OpenAI/Facebook/Zalo popups) preserving window.opener!
      if (
        (url === 'about:blank' && disposition === 'new-window') ||
        (isOAuthOrPopupUrl(url) &&
          (disposition === 'new-window' || disposition === 'foreground-tab' || disposition === 'default'))
      ) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 540,
            height: 700,
            autoHideMenuBar: true,
            backgroundColor: '#FFFFFF',
            webPreferences: {
              partition,
              contextIsolation: true,
              nodeIntegration: false,
            },
          },
        };
      }

      if (!url || !/^https?:\/\//i.test(url)) {
        return { action: 'deny' };
      }

      sendToMain('kairo:open-tab', url);
      return { action: 'deny' };
    });

    // Native Browser Right-Click Context Menu for every <webview>
    contents.on('context-menu', (_e, params) => {
      const template = [];
      const selected = (params.selectionText || '').trim();

      if (params.linkURL && /^https?:\/\//i.test(params.linkURL)) {
        template.push(
          {
            label: 'Mở liên kết trong tab mới',
            click: () => sendToMain('kairo:open-tab', params.linkURL),
          },
          {
            label: 'Sao chép địa chỉ liên kết',
            click: () => clipboard.writeText(params.linkURL),
          },
          { type: 'separator' }
        );
      }

      if (params.mediaType === 'image' && params.srcURL) {
        template.push(
          {
            label: 'Sao chép hình ảnh',
            click: () => contents.copyImageAt(params.x, params.y),
          },
          {
            label: 'Sao chép địa chỉ ảnh',
            click: () => clipboard.writeText(params.srcURL),
          },
          {
            label: 'Lưu ảnh về máy...',
            click: () => contents.downloadURL(params.srcURL),
          },
          { type: 'separator' }
        );
      }

      if (params.isEditable) {
        template.push(
          { label: 'Cắt', role: 'cut', enabled: params.editFlags.canCut },
          { label: 'Sao chép', role: 'copy', enabled: params.editFlags.canCopy },
          { label: 'Dán', role: 'paste', enabled: params.editFlags.canPaste },
          { label: 'Chọn tất cả', role: 'selectAll' },
          { type: 'separator' }
        );
      } else if (selected) {
        const preview = selected.length > 32 ? `${selected.slice(0, 32)}…` : selected;
        template.push(
          {
            label: 'Sao chép',
            click: () => clipboard.writeText(selected),
          },
          {
            label: `Tìm Google “${preview}”`,
            click: () =>
              sendToMain(
                'kairo:open-tab',
                `https://www.google.com/search?q=${encodeURIComponent(selected)}`
              ),
          },
          {
            label: `Dịch nhanh “${preview}” (Việt ⇄ Anh)`,
            click: () => sendToMain('kairo:quick-translate', selected),
          },
          { type: 'separator' }
        );
      }

      template.push(
        {
          label: 'Quay lại',
          enabled: contents.canGoBack(),
          click: () => contents.goBack(),
        },
        {
          label: 'Tiến tới',
          enabled: contents.canGoForward(),
          click: () => contents.goForward(),
        },
        {
          label: 'Tải lại trang',
          click: () => contents.reload(),
        },
        { type: 'separator' },
        {
          label: 'Kiểm tra phần tử (Inspect)',
          click: () => contents.inspectElement(params.x, params.y),
        }
      );

      const menu = Menu.buildFromTemplate(template);
      if (mainWindow && !mainWindow.isDestroyed()) {
        menu.popup({ window: mainWindow });
      }
    });
  }
});

// Safe IPC bridge handlers
ipcMain.handle('kairo:get-info', () => ({
  isDesktop: true,
  platform: process.platform,
  appVersion: app.getVersion(),
  electronVersion: process.versions.electron,
  chromeVersion: process.versions.chrome,
  adBlockLevel: currentAdBlockLevel,
  blockedCount: sessionBlockedCount,
  updateMode: activeUiMode,
  liveUiUrl: KAIRO_LIVE_URL,
  frameless: true,
}));

ipcMain.handle('kairo:window-control', (_event, action) => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false, isMaximized: false };
  if (action === 'minimize') {
    mainWindow.minimize();
  } else if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === 'close') {
    mainWindow.close();
  }
  return { ok: true, isMaximized: mainWindow.isMaximized() };
});

ipcMain.handle('kairo:reload-live-ui', async () => {
  try {
    await session.defaultSession.clearCache();
    if (mainWindow && !mainWindow.isDestroyed()) {
      const target =
        app.isPackaged && (await checkRemoteLiveReady(KAIRO_LIVE_URL))
          ? KAIRO_LIVE_URL
          : mainWindow.webContents.getURL();
      activeUiMode = target.startsWith(KAIRO_LIVE_URL) ? 'live-ota' : activeUiMode;
      await mainWindow.loadURL(target);
      return { ok: true, mode: activeUiMode };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('kairo:set-adblock', (_event, level) => {
  if (level === 'off' || level === 'standard' || level === 'strict') {
    currentAdBlockLevel = level;
  }
  return { adBlockLevel: currentAdBlockLevel };
});

ipcMain.handle('kairo:clear-browsing-data', async () => {
  const sessionsToClear = [
    ...WORKSPACE_PARTITIONS.map((p) => session.fromPartition(p)),
    session.fromPartition('kairo-incognito'),
  ];
  await Promise.all(
    sessionsToClear.flatMap((ses) => [
      ses.clearCache(),
      ses.clearStorageData({ storages: ['cookies', 'localstorage', 'cachestorage'] }),
    ])
  );
  return { ok: true };
});

ipcMain.handle('kairo:open-external', async (_event, rawUrl) => {
  if (typeof rawUrl === 'string' && /^https?:\/\//i.test(rawUrl)) {
    await shell.openExternal(rawUrl);
    return { ok: true };
  }
  return { ok: false };
});

// Turbo Hover Preconnect: warms DNS + TCP + TLS sockets on the active workspace partition BEFORE click!
ipcMain.handle('kairo:preconnect', (_event, payload) => {
  const rawUrl = typeof payload === 'string' ? payload : payload?.url;
  const workspaceId = typeof payload === 'object' ? payload?.workspaceId : 'personal';
  if (typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl)) return { ok: false };
  try {
    const origin = new URL(rawUrl).origin;
    const ses = session.fromPartition(resolveWorkspacePartition(workspaceId, false));
    ses.preconnect({ url: origin, numSockets: 2 });
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

// Download Manager Actions (open file, reveal in Explorer/Finder, cancel)
ipcMain.handle('kairo:download-action', async (_event, payload) => {
  const { action, id, savePath } = payload || {};
  try {
    if (action === 'cancel' && id && activeDownloads.has(id)) {
      activeDownloads.get(id).cancel();
      return { ok: true };
    }
    if (action === 'open' && typeof savePath === 'string' && savePath) {
      const err = await shell.openPath(savePath);
      return { ok: !err };
    }
    if (action === 'show-in-folder' && typeof savePath === 'string' && savePath) {
      shell.showItemInFolder(savePath);
      return { ok: true };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
});

// Quick Screenshot Capture (supports cropped viewport rect!)
ipcMain.handle('kairo:capture-screenshot', async (_event, rect) => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  try {
    const captureRect =
      rect &&
      typeof rect.width === 'number' &&
      typeof rect.height === 'number' &&
      rect.width > 40 &&
      rect.height > 40
        ? {
            x: Math.max(0, Math.round(rect.x || 0)),
            y: Math.max(0, Math.round(rect.y || 0)),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          }
        : undefined;
    const img = captureRect
      ? await mainWindow.webContents.capturePage(captureRect)
      : await mainWindow.webContents.capturePage();
    const size = img.getSize();
    return {
      ok: true,
      dataUrl: img.toDataURL(),
      width: size.width,
      height: size.height,
    };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('kairo:copy-image-dataurl', (_event, dataUrl) => {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return { ok: false };
  try {
    const img = nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(img);
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('kairo:save-image-dataurl', async (_event, payload) => {
  const { dataUrl, suggestedName } = payload || {};
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return { ok: false };
  try {
    const defaultPath = path.join(
      app.getPath('pictures'),
      suggestedName || `kairo-screenshot-${Date.now()}.png`
    );
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: 'Lưu ảnh chụp màn hình',
      defaultPath,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    const img = nativeImage.createFromDataURL(dataUrl);
    fs.writeFileSync(result.filePath, img.toPNG());
    return { ok: true, filePath: result.filePath };
  } catch {
    return { ok: false };
  }
});

// Auto-Updater IPC handlers
ipcMain.handle('kairo:check-update', async () => runUpdateCheck());
ipcMain.handle('kairo:install-update', async () => {
  if (updateDownloadedReady && autoUpdater) {
    autoUpdater.quitAndInstall();
    return { ok: true };
  }
  if (latestReleaseFallbackUrl) {
    await shell.openExternal(latestReleaseFallbackUrl);
    return { ok: true };
  }
  return { ok: false };
});

// Clean top-level Chromium BrowserWindow for Google/YouTube Sign-In (isolated to active workspace partition!)
ipcMain.handle('kairo:google-signin', async (_event, payload) => {
  const targetUrl =
    payload && typeof payload.url === 'string' && /^https?:\/\//i.test(payload.url)
      ? payload.url
      : 'https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F';
  const partition = resolveWorkspacePartition(payload?.workspaceId, Boolean(payload?.isIncognito));
  const ses = session.fromPartition(partition);
  await clearStaleGoogleRejectionCookies(ses);

  return new Promise((resolve) => {
    const winIconPath = path.join(__dirname, 'icon.ico');
    const pngIconPath = path.join(__dirname, 'icon.png');
    const iconPath =
      process.platform === 'win32' && fs.existsSync(winIconPath) ? winIconPath : pngIconPath;

    const authWin = new BrowserWindow({
      width: 540,
      height: 700,
      parent: mainWindow || undefined,
      modal: false,
      title: 'Đăng nhập Google — Kairo Browser',
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      autoHideMenuBar: true,
      backgroundColor: '#FFFFFF',
      webPreferences: {
        partition,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    let signedIn = false;
    authWin.webContents.setUserAgent(CHROME_UA);

    const checkSignedInRedirect = (navUrl) => {
      try {
        const parsed = new URL(navUrl);
        if (
          (parsed.hostname.endsWith('youtube.com') && !parsed.hostname.startsWith('accounts.')) ||
          parsed.hostname === 'myaccount.google.com' ||
          parsed.hostname === 'mail.google.com'
        ) {
          signedIn = true;
          if (!authWin.isDestroyed()) authWin.close();
        }
      } catch {
        // ignore
      }
    };

    authWin.webContents.on('did-navigate', (_e, navUrl) => checkSignedInRedirect(navUrl));
    authWin.webContents.on('did-redirect-navigation', (_e, navUrl) => checkSignedInRedirect(navUrl));
    authWin.on('closed', () => resolve({ signedIn }));
    authWin.loadURL(targetUrl, { userAgent: CHROME_UA });
  });
});

app.whenReady().then(async () => {
  configureSession(session.defaultSession, 'default');
  for (const part of WORKSPACE_PARTITIONS) {
    const ses = session.fromPartition(part);
    configureSession(ses, part);
    await clearStaleGoogleRejectionCookies(ses);
  }
  const incogSes = session.fromPartition('kairo-incognito');
  configureSession(incogSes, 'kairo-incognito');

  // Pre-warm DNS/TCP/TLS connections to default reference portals & Google on launch
  const personalSes = session.fromPartition('persist:kairo-personal');
  for (const warmOrigin of [
    'https://roarcoffee.vn',
    'https://vinaoffice.asia',
    'https://nexoerp.asia',
    'https://www.google.com',
  ]) {
    try {
      personalSes.preconnect({ url: warmOrigin, numSockets: 2 });
    } catch {
      // ignore
    }
  }

  setupAutoUpdater();
  const startUrl = await resolveStartUrl();
  createMainWindow(startUrl);

  if (app.isPackaged) {
    setTimeout(() => {
      runUpdateCheck().catch(() => {});
    }, 6000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(startUrl);
    }
  });
});

app.on('window-all-closed', () => {
  if (adFlushTimer) {
    clearTimeout(adFlushTimer);
    adFlushTimer = null;
  }
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  if (embeddedServer) {
    embeddedServer.close();
    embeddedServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
