const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const KAIRO_PORT = Number(process.env.KAIRO_PORT || 3000);
const KAIRO_DEV_URL = process.env.KAIRO_URL || `http://127.0.0.1:${KAIRO_PORT}`;
const ROOT_DIR = path.resolve(__dirname, '..');

// Modern Chrome User-Agent (removes Electron token so Google, Facebook, Shopee, WhatsApp Web work natively)
const CHROME_UA =
  process.platform === 'darwin'
    ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Real Chromium network-level Ad & Tracker blocklist
const AD_TRACKER_PATTERNS = [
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
];

const STRICT_EXTRA_PATTERNS = [
  'sentry.io',
  'fullstory.com',
  'logrocket.com',
  'datadoghq.com',
  'newrelic.com',
  'bugsnag.com',
  'intercom.io',
  'onesignal.com',
];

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

let mainWindow = null;
let serverProcess = null;
let embeddedServer = null;
let currentAdBlockLevel = 'standard';
let sessionBlockedCount = 0;

function isUrlBlockedByAdShield(urlString) {
  if (currentAdBlockLevel === 'off') return false;
  try {
    const parsed = new URL(urlString);
    const host = parsed.hostname.toLowerCase();
    if (host === '127.0.0.1' || host === 'localhost') return false;
    const hitStandard = AD_TRACKER_PATTERNS.some((d) => host === d || host.endsWith(`.${d}`));
    if (hitStandard) return true;
    if (currentAdBlockLevel === 'strict') {
      return STRICT_EXTRA_PATTERNS.some((d) => host === d || host.endsWith(`.${d}`));
    }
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
    if (isUrlBlockedByAdShield(details.url)) {
      sessionBlockedCount += 1;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('kairo:ad-blocked', {
          count: sessionBlockedCount,
          url: details.url,
        });
      }
      callback({ cancel: true });
      return;
    }
    callback({ cancel: false });
  });
}

function checkServerReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(900, () => {
      req.destroy();
      resolve(false);
    });
  });
}

// Standalone embedded static server for packaged .exe / .dmg installers (zero Node/npm required on user PC!)
function startEmbeddedDistServer(distDir) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let target = path.join(distDir, safeRel === '/' ? 'index.html' : safeRel);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        target = path.join(distDir, 'index.html');
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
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
  const iconPath = path.join(__dirname, 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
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

app.whenReady().then(async () => {
  configureSession(session.defaultSession);
  configureSession(session.fromPartition('persist:kairo'));
  configureSession(session.fromPartition('kairo-incognito'));

  const startUrl = await resolveStartUrl();
  createMainWindow(startUrl);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(startUrl);
    }
  });
});

app.on('window-all-closed', () => {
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
