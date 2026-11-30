/**
 * Unit tests for Theme Preference and Application Logic.
 * Tests reading, writing, defaulting, OS media query resolution, DOM class manipulation, and custom event broadcasting.
 */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  THEME_STORAGE_KEY,
  getStoredThemePreference,
  applyTheme,
  setStoredThemePreference,
} from '../src/lib/theme.ts';
import type { ThemePreference } from '../src/types/index.ts';

// In-memory mock localStorage
class MockLocalStorage {
  private store: Map<string, string> = new Map();
  public shouldThrow = false;

  getItem(key: string): string | null {
    if (this.shouldThrow) throw new Error('Access denied');
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.shouldThrow) throw new Error('Quota exceeded');
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

// Mock DOM element for document.documentElement
class MockClassList {
  private classes: Set<string> = new Set();

  add(c: string) {
    this.classes.add(c);
  }

  remove(c: string) {
    this.classes.delete(c);
  }

  contains(c: string): boolean {
    return this.classes.has(c);
  }

  get value(): string {
    return Array.from(this.classes).join(' ');
  }

  clear() {
    this.classes.clear();
  }
}

class MockElement {
  public classList = new MockClassList();
  public style: { colorScheme?: string } = {};
}

const mockStorage = new MockLocalStorage();
const mockRoot = new MockElement();

let prefersDarkMatches = false;
let dispatchedEvents: CustomEvent[] = [];

// Setup global mocks
// @ts-expect-error Mocking global localStorage
globalThis.localStorage = mockStorage;

// @ts-expect-error Mocking global document
globalThis.document = {
  documentElement: mockRoot as unknown as HTMLElement,
};

// @ts-expect-error Mocking global window
globalThis.window = {
  matchMedia: (query: string) => ({
    matches: prefersDarkMatches,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
  dispatchEvent: (event: Event) => {
    dispatchedEvents.push(event as CustomEvent);
    return true;
  },
};

beforeEach(() => {
  mockStorage.clear();
  mockStorage.shouldThrow = false;
  mockRoot.classList.clear();
  mockRoot.style = {};
  prefersDarkMatches = false;
  dispatchedEvents = [];
});

test('1. getStoredThemePreference defaults to "system" when storage is empty', () => {
  const pref = getStoredThemePreference();
  assert.strictEqual(pref, 'system');
});

test('2. getStoredThemePreference retrieves valid stored preferences', () => {
  mockStorage.setItem(THEME_STORAGE_KEY, 'light');
  assert.strictEqual(getStoredThemePreference(), 'light');

  mockStorage.setItem(THEME_STORAGE_KEY, 'dark');
  assert.strictEqual(getStoredThemePreference(), 'dark');

  mockStorage.setItem(THEME_STORAGE_KEY, 'system');
  assert.strictEqual(getStoredThemePreference(), 'system');
});

test('3. getStoredThemePreference falls back to "system" on invalid stored value', () => {
  mockStorage.setItem(THEME_STORAGE_KEY, 'invalid-value');
  assert.strictEqual(getStoredThemePreference(), 'system');

  mockStorage.setItem(THEME_STORAGE_KEY, '');
  assert.strictEqual(getStoredThemePreference(), 'system');
});

test('4. getStoredThemePreference falls back to "system" when localStorage throws', () => {
  mockStorage.shouldThrow = true;
  assert.strictEqual(getStoredThemePreference(), 'system');
});

test('5. applyTheme("light") sets .light class, removes .dark, and sets colorScheme to light', () => {
  mockRoot.classList.add('dark');
  applyTheme('light');

  assert.strictEqual(mockRoot.classList.contains('light'), true);
  assert.strictEqual(mockRoot.classList.contains('dark'), false);
  assert.strictEqual(mockRoot.style.colorScheme, 'light');
});

test('6. applyTheme("dark") sets .dark class, removes .light, and sets colorScheme to dark', () => {
  mockRoot.classList.add('light');
  applyTheme('dark');

  assert.strictEqual(mockRoot.classList.contains('dark'), true);
  assert.strictEqual(mockRoot.classList.contains('light'), false);
  assert.strictEqual(mockRoot.style.colorScheme, 'dark');
});

test('7. applyTheme("system") follows OS media query when prefers-color-scheme is dark', () => {
  prefersDarkMatches = true;
  applyTheme('system');

  assert.strictEqual(mockRoot.classList.contains('dark'), true);
  assert.strictEqual(mockRoot.classList.contains('light'), false);
  assert.strictEqual(mockRoot.style.colorScheme, 'dark');
});

test('8. applyTheme("system") follows OS media query when prefers-color-scheme is light', () => {
  prefersDarkMatches = false;
  applyTheme('system');

  assert.strictEqual(mockRoot.classList.contains('light'), true);
  assert.strictEqual(mockRoot.classList.contains('dark'), false);
  assert.strictEqual(mockRoot.style.colorScheme, 'light');
});

test('9. setStoredThemePreference persists preference, applies classes, and dispatches pb_theme_change event', () => {
  setStoredThemePreference('dark');

  assert.strictEqual(mockStorage.getItem(THEME_STORAGE_KEY), 'dark');
  assert.strictEqual(mockRoot.classList.contains('dark'), true);
  assert.strictEqual(mockRoot.classList.contains('light'), false);
  assert.strictEqual(dispatchedEvents.length, 1);
  assert.strictEqual(dispatchedEvents[0].type, 'pb_theme_change');
  assert.strictEqual((dispatchedEvents[0] as unknown as { detail: ThemePreference }).detail, 'dark');
});

test('10. setStoredThemePreference handles storage errors gracefully', () => {
  mockStorage.shouldThrow = true;
  // Should not throw
  assert.doesNotThrow(() => {
    setStoredThemePreference('light');
  });
  // DOM is still updated
  assert.strictEqual(mockRoot.classList.contains('light'), true);
});
