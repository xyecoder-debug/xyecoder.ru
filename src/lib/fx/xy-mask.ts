/**
 * Pixel mask for the hero XY monogram plus a deterministic sampler that turns
 * the mask into particle targets.
 */

import {mulberry32} from './math';

/**
 * Bold X and Y glyphs, 11 rows tall and 25 columns wide. `1` is a filled cell,
 * everything else is empty. The two letters are separated by a three-column
 * gap.
 */
export const XY_MASK: string[] = [
  '1100000001100011000000011',
  '1100000001100001100000110',
  '0110000011000000110001100',
  '0011000110000000011011000',
  '0001101100000000001110000',
  '0000111000000000001110000',
  '0000111000000000001110000',
  '0001101100000000001110000',
  '0011000110000000001110000',
  '0110000011000000001110000',
  '1100000001100000001110000',
];

/**
 * Sample `count` normalized `[x, y]` points (each in `0..1`) from a string mask
 * where `1` marks a filled cell. Points are evenly distributed over the filled
 * cells (cycling when `count` exceeds them) and jittered inside their cell by a
 * seeded generator, so repeated calls with the same arguments are identical.
 * Returns an empty array for an empty mask or a non-positive count.
 */
export function sampleMask(rows: string[], count: number): [number, number][] {
  const height = rows.length;
  if (height === 0 || count <= 0) return [];

  let width = 0;
  for (const row of rows) width = Math.max(width, row.length);
  if (width === 0) return [];

  const cells: [number, number][] = [];
  for (let y = 0; y < height; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') cells.push([x, y]);
    }
  }
  if (cells.length === 0) return [];

  const points: [number, number][] = [];
  const rng = mulberry32((count * 2654435761) ^ cells.length);
  for (let i = 0; i < count; i++) {
    const cell = cells[Math.floor((i * cells.length) / count)];
    const jx = (rng() - 0.5) * 0.6;
    const jy = (rng() - 0.5) * 0.6;
    points.push([(cell[0] + 0.5 + jx) / width, (cell[1] + 0.5 + jy) / height]);
  }
  return points;
}
