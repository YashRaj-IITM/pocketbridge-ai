/**
 * Hook for managing and reacting to theme preference changes.
 */
import { useState, useEffect } from 'react';
import type { ThemePreference } from '../types';
import {
  getStoredThemePreference,
  setStoredThemePreference,
  applyTheme,
} from '../lib/theme';

export function useTheme() {
  const [theme, setThemeState] = useState<ThemePreference>(() => getStoredThemePreference());

  useEffect(() => {
    applyTheme(theme);

    if (theme === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyTheme('system');
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
  }, [theme]);

  // Synchronize across multiple components and tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustomChange = (e: Event) => {
      const custom = e as CustomEvent<ThemePreference>;
      if (custom.detail) {
        setThemeState(custom.detail);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'pb_theme_preference') {
        setThemeState(getStoredThemePreference());
      }
    };

    window.addEventListener('pb_theme_change', handleCustomChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('pb_theme_change', handleCustomChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  function setTheme(newTheme: ThemePreference) {
    setThemeState(newTheme);
    setStoredThemePreference(newTheme);
  }

  return { theme, setTheme };
}
