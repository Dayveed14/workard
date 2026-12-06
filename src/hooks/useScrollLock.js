import { useEffect } from 'react';

// Stops the page behind a menu or pop-up from scrolling while it's open.
//
// iPhone Safari ignores `overflow: hidden` on <body>, so the page underneath kept scrolling
// (and the public menu flickered as the top bar changed). Pinning <body> with position: fixed
// works everywhere; we remember where the page was and put it back when the last lock closes.
// Several locks can be open at once (a pop-up over an open menu): only the last one unpins.
let locks = 0;
let savedY = 0;

function lock() {
  locks += 1;
  if (locks > 1) return;
  savedY = window.scrollY;
  const { style } = document.body;
  style.position = 'fixed';
  style.top = `-${savedY}px`;
  style.left = '0';
  style.right = '0';
  style.width = '100%';
  style.overflow = 'hidden';
}

function unlock() {
  locks = Math.max(0, locks - 1);
  if (locks > 0) return;
  const { style } = document.body;
  style.position = '';
  style.top = '';
  style.left = '';
  style.right = '';
  style.width = '';
  style.overflow = '';
  // jump straight back (the site uses smooth scrolling, which would animate this)
  window.scrollTo({ top: savedY, left: 0, behavior: 'instant' });
}

export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    lock();
    return unlock;
  }, [active]);
}
