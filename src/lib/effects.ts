export type Theme = 'dark' | 'light' | 'crt';

export const THEME_KEY = 'xyecoder-theme';
export const THEME_EVENT = 'xyecoder:theme';

export function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light' || value === 'crt';
}

export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'dark';
  const value = document.documentElement.dataset.theme;
  return value === 'light' || value === 'crt' ? value : 'dark';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies): theme still applies.
  }
  window.dispatchEvent(new CustomEvent<Theme>(THEME_EVENT, {detail: theme}));
}

/** The normal switch: light <-> dark. The hidden palette stays out of it. */
export function toggleTheme(): Theme {
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

/**
 * The long-press switch: enters the hidden amber CRT palette, and leaves it
 * for dark on the next long press (the toggle is reachable again).
 */
export function toggleSecretTheme(): Theme {
  const next: Theme = getTheme() === 'crt' ? 'dark' : 'crt';
  applyTheme(next);
  return next;
}

// Runs before first paint so a saved theme never flashes the wrong palette.
// Keeping it in sync with `getTheme` is the only rule; the old `xyecoder-crt`
// key is a leftover from a previous CRT experiment and is simply dropped.
export const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement;localStorage.removeItem('xyecoder-crt');var t=localStorage.getItem('xyecoder-theme');if(t==='light'||t==='crt')d.dataset.theme=t;}catch(e){}})();`;
