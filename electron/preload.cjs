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
