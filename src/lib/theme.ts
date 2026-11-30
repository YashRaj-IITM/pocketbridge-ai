/**
 * Theme management for PocketBridge AI.
 * Supports: 'light', 'dark', 'system' (syncs with OS setting).
 * Persists in localStorage under 'pb_theme_preference'.
 */
import type { ThemePreference } from '../types';

export const THEME_STORAGE_KEY = 'pb_theme_preference';

export function getStoredThemePreference(): ThemePreference {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {}
  return 'system';
}

export function applyTheme(pref: ThemePreference): void {
  if (typeof document === 'undefined') return;

  try {
    const isDark =
      pref === 'dark' ||
      (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.classList.remove('light');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      root.style.colorScheme = 'light';
    }
  } catch {}
}

export function setStoredThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {}
  applyTheme(pref);
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('pb_theme_change', { detail: pref }));
    } catch {}
  }
}
