import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Ignore noisy unhandled errors injected by third-party browser extensions (e.g. MetaMask inpage.js)
function isThirdPartyExtensionError(reasonOrEvent: unknown): boolean {
  if (!reasonOrEvent) return false;
  let text = '';
  try {
    text =
      typeof reasonOrEvent === 'string'
        ? reasonOrEvent
        : reasonOrEvent instanceof Error
        ? `${reasonOrEvent.message} ${reasonOrEvent.stack || ''} ${String(reasonOrEvent)}`
        : typeof reasonOrEvent === 'object'
        ? `${String((reasonOrEvent as { message?: unknown }).message || '')} ${String(
            (reasonOrEvent as { filename?: unknown }).filename || ''
          )} ${String((reasonOrEvent as { stack?: unknown }).stack || '')} ${String(reasonOrEvent)}`
        : String(reasonOrEvent);
  } catch {
    return false;
  }
  return (
    text.includes('chrome-extension://') ||
    text.includes('moz-extension://') ||
    text.includes('safari-extension://') ||
    text.includes('Failed to connect to MetaMask')
  );
}

window.addEventListener(
  'unhandledrejection',
  (event) => {
    if (isThirdPartyExtensionError(event.reason)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

window.addEventListener(
  'error',
  (event) => {
    if (isThirdPartyExtensionError(event.error) || isThirdPartyExtensionError(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

// Inside Electron Desktop (Live OTA mode), unregister PWA Service Workers so GitHub/Vercel updates apply immediately
if (
  typeof window !== 'undefined' &&
  (window as Window & { kairoDesktop?: { isDesktop?: boolean } }).kairoDesktop?.isDesktop &&
  'serviceWorker' in navigator
) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      regs.forEach((r) => {
        void r.unregister();
      });
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
