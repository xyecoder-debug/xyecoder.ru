export type Theme = 'dark' | 'light';

const THEME_KEY = 'xyecoder-theme';
const CRT_KEY = 'xyecoder-crt';
const ANNOTATIONS_KEY = 'cursor-annotations';

export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies): theme still applies.
  }
  window.dispatchEvent(new CustomEvent<Theme>('xyecoder:theme', {detail: theme}));
}

export function toggleTheme(): Theme {
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

export function isCrtOn(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.crt === 'on';
}

export function setCrt(on: boolean) {
  document.documentElement.dataset.crt = on ? 'on' : 'off';
  try {
    localStorage.setItem(CRT_KEY, on ? 'on' : 'off');
  } catch {
    // Same as above: the visual effect does not depend on storage.
  }
  window.dispatchEvent(new CustomEvent<boolean>('xyecoder:crt', {detail: on}));
}

export function toggleCrt(): boolean {
  const next = !isCrtOn();
  setCrt(next);
  return next;
}

export function dispatchCat(action: 'wake' | 'sleep' | 'feed') {
  window.dispatchEvent(new CustomEvent<string>('xyecoder:cat', {detail: action}));
}

export function areAnnotationsEnabled(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    return localStorage.getItem(ANNOTATIONS_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setAnnotationsEnabled(on: boolean) {
  try {
    localStorage.setItem(ANNOTATIONS_KEY, on ? '1' : '0');
  } catch {
    // Same as the other preferences: the toggle still applies this session.
  }
  window.dispatchEvent(new CustomEvent<boolean>('xyecoder:annotations', {detail: on}));
}
