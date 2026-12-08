// localStorage wrapper with namespaced keys (SPEC 12).
// Storage can be missing, full or blocked (private windows, wiped kiosks), so every
// call is wrapped and falls back to the default instead of throwing.

import { STORAGE_PREFIX } from './config.js';

function available() {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

export function load(key, fallback = null) {
  if (!available()) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  if (!available()) return false;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key) {
  if (!available()) return;
  try {
    window.localStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    // Nothing useful to do; the value will simply stay.
  }
}
