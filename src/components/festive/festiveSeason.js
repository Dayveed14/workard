// ============================================================
// The festive season: 1 December to 6 January, by the visitor's own date.
// Outside those dates nothing festive shows (and nothing festive runs).
//
// Visitors can switch the decorations off. That choice is remembered for
// this season only, so next December they come back on by themselves.
//
// Preview outside the season: add ?festive=on to the address (?festive=off stops the preview).
// ============================================================
import { useSyncExternalStore } from 'react';

const OFF_KEY = 'workard:festive-off'; // holds the season it was switched off for, e.g. "2026"
const PREVIEW_KEY = 'workard:festive-preview';
const CHANGED = 'workard:festive-changed';

// Which season a date falls in: "2026" for 1 Dec 2026 – 6 Jan 2027. null outside it.
export function seasonOf(date = new Date()) {
  const month = date.getMonth(); // 0 = January
  const day = date.getDate();
  if (month === 11) return String(date.getFullYear());
  if (month === 0 && day <= 6) return String(date.getFullYear() - 1);
  return null;
}

// The year to wish a happy new year for: 2027 in December 2026, and still 2027 in early January
export function newYearOf(date = new Date()) {
  return date.getMonth() === 11 ? date.getFullYear() + 1 : date.getFullYear();
}

// Browser storage can be missing or blocked (private mode, some in-app browsers)
function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // not saved: the switch still works until the page is closed
  }
}

// ?festive=on / ?festive=off in the address turns the preview on or off
function readPreviewFromAddress() {
  if (typeof window === 'undefined') return;
  const wanted = new URLSearchParams(window.location.search).get('festive');
  if (wanted === 'on') write(PREVIEW_KEY, '1');
  if (wanted === 'off') write(PREVIEW_KEY, null);
}
readPreviewFromAddress();

let switchedOffNow = false; // used when storage is blocked

function snapshot() {
  const today = new Date();
  const preview = read(PREVIEW_KEY) === '1';
  const season = seasonOf(today) || (preview ? String(today.getFullYear()) : null);
  const off = season !== null && (read(OFF_KEY) === season || switchedOffNow);
  // A plain string, so React can tell when it really changed
  return season === null ? 'out' : off ? 'off' : 'on';
}

function subscribe(onChange) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange); // another tab flipped the switch
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

// For every festive piece on the page:
//   inSeason: it's 1 Dec – 6 Jan (or a preview)
//   on:       in season and the visitor hasn't switched it off
export function useFestive() {
  const state = useSyncExternalStore(subscribe, snapshot, () => 'out');
  const setOn = (wanted) => {
    const today = new Date();
    const season = seasonOf(today) || String(today.getFullYear());
    switchedOffNow = !wanted;
    write(OFF_KEY, wanted ? null : season);
    window.dispatchEvent(new Event(CHANGED));
  };
  return { inSeason: state !== 'out', on: state === 'on', setOn };
}
