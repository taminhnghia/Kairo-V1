const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kairoDesktop', {
  isDesktop: true,
  platform: process.platform,
  chromeVersion: process.versions.chrome,
  electronVersion: process.versions.electron,

  getInfo: () => ipcRenderer.invoke('kairo:get-info'),
  setAdBlockLevel: (level) => ipcRenderer.invoke('kairo:set-adblock', level),
  clearBrowsingData: () => ipcRenderer.invoke('kairo:clear-browsing-data'),
  openExternal: (url) => ipcRenderer.invoke('kairo:open-external', url),
  preconnect: (url, workspaceId) => ipcRenderer.invoke('kairo:preconnect', { url, workspaceId }),
  reloadLiveUI: () => ipcRenderer.invoke('kairo:reload-live-ui'),
  openGoogleSignIn: (url, isIncognito, workspaceId) =>
    ipcRenderer.invoke('kairo:google-signin', {
      url,
      isIncognito: Boolean(isIncognito),
      workspaceId,
    }),

  // Frameless native window controls & Taskbar Window Annotation
  windowControl: (action) => ipcRenderer.invoke('kairo:window-control', action),
  setWindowMeta: (payload) => ipcRenderer.invoke('kairo:set-window-meta', payload),
  openNewWindow: (label) => ipcRenderer.invoke('kairo:new-window', { label }),
  onWindowMaximized: (callback) => {
    const listener = (_event, isMaximized) => callback(Boolean(isMaximized));
    ipcRenderer.on('kairo:window-maximized', listener);
    return () => ipcRenderer.removeListener('kairo:window-maximized', listener);
  },

  // Real Chromium Download Manager
  downloadAction: (payload) => ipcRenderer.invoke('kairo:download-action', payload),
  onDownloadUpdated: (callback) => {
    const listener = (_event, item) => callback(item);
    ipcRenderer.on('kairo:download-updated', listener);
    return () => ipcRenderer.removeListener('kairo:download-updated', listener);
  },

  // Quick Screenshot Capture & Clipboard/Save
  captureScreenshot: (rect) => ipcRenderer.invoke('kairo:capture-screenshot', rect),
  copyImageDataUrl: (dataUrl) => ipcRenderer.invoke('kairo:copy-image-dataurl', dataUrl),
  saveImageDataUrl: (dataUrl, suggestedName) =>
    ipcRenderer.invoke('kairo:save-image-dataurl', { dataUrl, suggestedName }),

  // Native Auto-Updater
  checkForUpdate: () => ipcRenderer.invoke('kairo:check-update'),
  installUpdate: () => ipcRenderer.invoke('kairo:install-update'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('kairo:update-status', listener);
    return () => ipcRenderer.removeListener('kairo:update-status', listener);
  },

  // Right-click Quick Translate event
  onQuickTranslate: (callback) => {
    const listener = (_event, text) => {
      if (typeof text === 'string' && text.trim()) callback(text.trim());
    };
    ipcRenderer.on('kairo:quick-translate', listener);
    return () => ipcRenderer.removeListener('kairo:quick-translate', listener);
  },

  // Built-in Media Downloader & Sniffer
  downloadUrl: (url, partition) => ipcRenderer.invoke('kairo:download-url', { url, partition }),
  onMediaDetected: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('kairo:media-detected', listener);
    return () => ipcRenderer.removeListener('kairo:media-detected', listener);
  },

  // Per-Profile Proxy / IP Manager
  setProfileProxy: (partition, proxy) =>
    ipcRenderer.invoke('kairo:set-profile-proxy', { partition, proxy }),
  checkProfileIp: (partition) => ipcRenderer.invoke('kairo:check-profile-ip', { partition }),

  // Chrome Unpacked Extension Manager
  listExtensions: () => ipcRenderer.invoke('kairo:list-extensions'),
  loadExtension: () => ipcRenderer.invoke('kairo:load-extension'),
  removeExtension: (id, extPath) => ipcRenderer.invoke('kairo:remove-extension', { id, path: extPath }),

  // 1-Click Site Burner & OS Auto-Launch on Startup
  burnSite: (url, partition) => ipcRenderer.invoke('kairo:burn-site', { url, partition }),
  getLaunchAtLogin: () => ipcRenderer.invoke('kairo:get-launch-at-login'),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke('kairo:set-launch-at-login', Boolean(enabled)),

  // Little Preview quick link overlay
  onLittlePreview: (callback) => {
    const listener = (_event, url) => {
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) callback(url);
    };
    ipcRenderer.on('kairo:little-preview', listener);
    return () => ipcRenderer.removeListener('kairo:little-preview', listener);
  },

  onOpenTab: (callback) => {
    const listener = (_event, url) => {
      if (typeof url === 'string') callback(url);
    };
    ipcRenderer.on('kairo:open-tab', listener);
    return () => ipcRenderer.removeListener('kairo:open-tab', listener);
  },

  onAdBlocked: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('kairo:ad-blocked', listener);
    return () => ipcRenderer.removeListener('kairo:ad-blocked', listener);
  },
});
