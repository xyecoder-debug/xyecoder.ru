/**
 * Canvas palette for every FX effect. Colors come from the `--fx-*` design
 * tokens so effects follow the active theme; missing or empty tokens fall back
 * to the dark-theme values.
 */

export type FxPalette = {
  /** Primary mark color (text-safe ink). */
  ink: string;
  /** Signal color for heads, sweeps and highlights. */
  accent: string;
  /** Translucent accent for glows and soft fills. */
  accentSoft: string;
  /** Lattice, rings and hairline strokes. */
  grid: string;
  /** Faint surface fills. */
  surface: string;
};

/** Dark-theme values, identical to the `--fx-*` defaults in globals.css. */
const FALLBACK: FxPalette = {
  ink: 'rgba(255,255,255,0.72)',
  accent: '#34d399',
  accentSoft: 'rgba(52,211,153,0.14)',
  grid: 'rgba(255,255,255,0.10)',
  surface: 'rgba(255,255,255,0.03)',
};

/**
 * Read the current `--fx-*` token values from the document root.
 * Always returns a complete palette: empty computed values are ignored so a
 * missing token can never make an effect invisible. On the server the dark
 * fallback is returned.
 */
export function readFxPalette(): FxPalette {
  if (typeof document === 'undefined') return {...FALLBACK};
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string): string => {
    const value = styles.getPropertyValue(name).trim();
    return value.length > 0 ? value : fallback;
  };
  return {
    ink: read('--fx-ink', FALLBACK.ink),
    accent: read('--fx-accent', FALLBACK.accent),
    accentSoft: read('--fx-accent-soft', FALLBACK.accentSoft),
    grid: read('--fx-grid', FALLBACK.grid),
    surface: read('--fx-surface', FALLBACK.surface),
  };
}
