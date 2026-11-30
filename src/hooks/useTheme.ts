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

  function setTheme(newTheme: ThemePreference) {
    setThemeState(newTheme);
    setStoredThemePreference(newTheme);
  }

  return { theme, setTheme };
}
