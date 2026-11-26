/// <reference types="vite-plugin-pwa/client" />
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __himachalApplyUpdate?: (reloadPage?: boolean) => Promise<void>;
  }
}

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.__himachalApplyUpdate = updateSW;
    window.dispatchEvent(new CustomEvent('pwa-need-refresh'));
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    window.setInterval(() => {
      if (navigator.onLine) {
        registration.update().catch(() => {});
      }
    }, 25000);
  },
});

window.__himachalApplyUpdate = updateSW;

createRoot(document.getElementById('root')!).render(<App />);
