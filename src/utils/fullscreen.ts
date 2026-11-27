import { useEffect, useState } from 'react';

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export function isDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export async function requestAppFullscreen(lockLandscape = false): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement;
  try {
    if (!isDocumentFullscreen()) {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else if (el.msRequestFullscreen) {
        await el.msRequestFullscreen();
      }
    }
  } catch {
    // Browser may ignore fullscreen outside user gesture or in iOS Safari
  }

  if (lockLandscape && typeof screen !== 'undefined') {
    try {
      const ori = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (ori?.lock) {
        await ori.lock('landscape');
      }
    } catch {
      // Orientation lock unsupported on iOS Safari / desktop
    }
  }
  return isDocumentFullscreen();
}

export async function exitAppFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;
  try {
    if (doc.fullscreenElement && doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // ignore
  }
}

export function useFullscreenStatus() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isDocumentFullscreen());

  useEffect(() => {
    const sync = () => setIsFullscreen(isDocumentFullscreen());
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  return {
    isFullscreen,
    enterFullscreen: (lockLandscape = false) => requestAppFullscreen(lockLandscape),
    exitFullscreen: exitAppFullscreen,
    toggleFullscreen: (lockLandscape = false) =>
      isDocumentFullscreen() ? exitAppFullscreen() : requestAppFullscreen(lockLandscape),
  };
}
