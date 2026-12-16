const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const KAIRO_PORT = Number(process.env.KAIRO_PORT || 3000);
const KAIRO_DEV_URL = process.env.KAIRO_URL || `http://127.0.0.1:${KAIRO_PORT}`;
const ROOT_DIR = path.resolve(__dirname, '..');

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
let currentAdBlockLevel = 'standard';
let sessionBlockedCount = 0;
let pendingBlockedDelta = 0;
let adFlushTimer = null;

function flushBlockedCounter() {
  adFlushTimer = null;
  if (pendingBlockedDelta <= 0) return;
  const delta = pendingBlockedDelta;
  pendingBlockedDelta = 0;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('kairo:ad-blocked', {
      count: sessionBlockedCount,
      delta,
    });
  }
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
    // Never block security/BotGuard/reCAPTCHA scripts during Google / YouTube authentication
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

function configureSession(ses) {
  ses.setUserAgent(CHROME_UA);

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

// Fast in-memory cached static server for packaged .exe / .dmg installers (zero Node/npm required on user PC!)
function startEmbeddedDistServer(distDir) {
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

      // Disable PWA Service Worker caching inside local desktop app for instant startup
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

    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      embeddedServer = srv;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

async function resolveStartUrl() {
  // 1. Packaged .exe / .dmg standalone mode
  const bundledDist = path.join(__dirname, 'dist');
  if (app.isPackaged && fs.existsSync(path.join(bundledDist, 'index.html'))) {
    return startEmbeddedDistServer(bundledDist);
  }

  // 2. Development mode: connect to running local Kairo server or spawn it
  if (await checkServerReady(KAIRO_DEV_URL)) {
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
      return KAIRO_DEV_URL;
    }
    await new Promise((r) => setTimeout(r, 350));
  }

  // Fallback to local dist/ if available
  const rootDist = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(path.join(rootDist, 'index.html'))) {
    return startEmbeddedDistServer(rootDist);
  }
  return KAIRO_DEV_URL;
}

function createMainWindow(startUrl) {
  const winIconPath = path.join(__dirname, 'icon.ico');
  const pngIconPath = path.join(__dirname, 'icon.png');
  const iconPath =
    process.platform === 'win32' && fs.existsSync(winIconPath) ? winIconPath : pngIconPath;
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: 'Kairo Browser',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#0B1120',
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

  mainWindow.webContents.setUserAgent(CHROME_UA);
  mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Intercept every <webview> created inside Kairo to route target="_blank" links into Kairo Tabs
app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    contents.setUserAgent(CHROME_UA);

    contents.setWindowOpenHandler(({ url, disposition }) => {
      if (!url || !/^https?:\/\//i.test(url)) {
        return { action: 'deny' };
      }
      const isAuthPopup =
        /accounts\.google\.com|appleid\.apple\.com|facebook\.com\/.*oauth|login\.microsoftonline\.com/i.test(
          url
        ) && disposition === 'new-window';
      if (isAuthPopup) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
          },
        };
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('kairo:open-tab', url);
      }
      return { action: 'deny' };
    });
  }
});

// Safe IPC bridge handlers
ipcMain.handle('kairo:get-info', () => ({
  isDesktop: true,
  platform: process.platform,
  electronVersion: process.versions.electron,
  chromeVersion: process.versions.chrome,
  adBlockLevel: currentAdBlockLevel,
  blockedCount: sessionBlockedCount,
}));

ipcMain.handle('kairo:set-adblock', (_event, level) => {
  if (level === 'off' || level === 'standard' || level === 'strict') {
    currentAdBlockLevel = level;
  }
  return { adBlockLevel: currentAdBlockLevel };
});

ipcMain.handle('kairo:clear-browsing-data', async () => {
  const persistSes = session.fromPartition('persist:kairo');
  const incogSes = session.fromPartition('kairo-incognito');
  await Promise.all([
    persistSes.clearCache(),
    persistSes.clearStorageData({ storages: ['cookies', 'localstorage', 'cachestorage'] }),
    incogSes.clearCache(),
    incogSes.clearStorageData(),
  ]);
  return { ok: true };
});

ipcMain.handle('kairo:open-external', async (_event, rawUrl) => {
  if (typeof rawUrl === 'string' && /^https?:\/\//i.test(rawUrl)) {
    await shell.openExternal(rawUrl);
    return { ok: true };
  }
  return { ok: false };
});

// Turbo Hover Preconnect: warms DNS + TCP + TLS sockets BEFORE the user clicks a link/bookmark!
ipcMain.handle('kairo:preconnect', (_event, rawUrl) => {
  if (typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl)) return { ok: false };
  try {
    const origin = new URL(rawUrl).origin;
    const persistSes = session.fromPartition('persist:kairo');
    persistSes.preconnect({ url: origin, numSockets: 2 });
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

// Clean top-level Chromium BrowserWindow for Google/YouTube Sign-In (shares persist:kairo session cookies!)
ipcMain.handle('kairo:google-signin', async (_event, payload) => {
  const targetUrl =
    payload && typeof payload.url === 'string' && /^https?:\/\//i.test(payload.url)
      ? payload.url
      : 'https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F';
  const partition = payload && payload.isIncognito ? 'kairo-incognito' : 'persist:kairo';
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
  const persistSes = session.fromPartition('persist:kairo');
  const incogSes = session.fromPartition('kairo-incognito');
  configureSession(session.defaultSession);
  configureSession(persistSes);
  configureSession(incogSes);
  await clearStaleGoogleRejectionCookies(persistSes);

  // Pre-warm DNS/TCP/TLS connections to default reference portals & Google on launch
  for (const warmOrigin of [
    'https://roarcoffee.vn',
    'https://vinaoffice.asia',
    'https://nexoerp.asia',
    'https://www.google.com',
  ]) {
    try {
      persistSes.preconnect({ url: warmOrigin, numSockets: 2 });
    } catch {
      // ignore
    }
  }

  const startUrl = await resolveStartUrl();
  createMainWindow(startUrl);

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
