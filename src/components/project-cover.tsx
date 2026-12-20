// Pixel-art project previews drawn as inline SVG grids: 32x24 cells of
// rectangles on a 4/3 canvas, so a cover fills its frame exactly at any size.
// Each project gets its own hand-built scene (no randomness at render time):
// TGRAT is a Windows-style desktop editor with a gear logo, code, a caret and a
// terminal prompt; xyecoder.ru is a browser window with a URL bar, a >_ prompt
// and a small network constellation. Tone groups are theme-aware:
// `currentColor` for ink (flips with the theme) and `text-brand-400` for accents.

type Tone = {opacity: number; accent?: boolean};

const TONES: Record<string, Tone> = {
  '1': {opacity: 0.1},
  '2': {opacity: 0.22},
  '3': {opacity: 0.4},
  '4': {opacity: 0.62},
  '5': {opacity: 0.95},
  a: {opacity: 1, accent: true},
  b: {opacity: 0.6, accent: true},
  c: {opacity: 0.3, accent: true},
};

// prettier-ignore
const TGRAT_ART = [
  '................................',
  '................................',
  '..4333333333333333333333333334..',
  '..322b2b2222222222222222222223..',
  '..32bbbbb222222222222222224243..',
  '..32bb2bb225555552333244222423..',
  '..32bbbbb222222222222222224243..',
  '..322b2b2222222222222222222223..',
  '..3333333333333333333333333333..',
  '..31211bbb44334442224411111113..',
  '..31211bbb43332211111111111113..',
  '..3121122223331111111111111113..',
  '..31211bb443441111111111111113..',
  '..312111144bb444aaa11111111113..',
  '..311111111111111aa11111111113..',
  '..31211114432b3311111111111113..',
  '..3222222222222222222222222223..',
  '..31a1111111111111111111111113..',
  '..311a111111111111aa1111111113..',
  '..31a11aaa11444411aa1111111113..',
  '..32a2333332222222222223333223..',
  '..4333333333333333333333333334..',
  '................................',
  '................................',
];

// prettier-ignore
const SITE_ART = [
  '................................',
  '................................',
  '..4333333333333333333333333334..',
  '..3222222222213333333333333123..',
  '..32aa24424423bb11444413331323..',
  '..32aa244244213333333333333123..',
  '..3222222222222222222222222223..',
  '..3111111111111111111111111113..',
  '..31aa111111111111111111111113..',
  '..31aa111111111113311331133313..',
  '..3111111111111111111111311113..',
  '..3144444444444111111111133c13..',
  '..313333333111111111111111cac3..',
  '..3133333333333333333311133c13..',
  '..3132a23232222222222311311113..',
  '..3131aa1111111111111311333113..',
  '..31311aa111111144411313111313..',
  '..313111aa11111111111313111113..',
  '..31311aa111111122111313111113..',
  '..3133aa333aaaa33aa33311111113..',
  '..3233322222222222222222333323..',
  '..4333333333333333333333333334..',
  '................................',
  '................................',
];

// Neutral fallback for any other repository: the same window language, a
// branch of code and one accented line.
// prettier-ignore
const GENERIC_ART = [
  '................................',
  '................................',
  '..4333333333333333333333333334..',
  '..3222222222222222222222222223..',
  '..32aa222222222244442242242243..',
  '..3222222222222222222222222223..',
  '..3222222222222222222222222223..',
  '..3222222222222222222222222223..',
  '..3333333333333333333333333333..',
  '..3121112222444411111111111113..',
  '..3121112222221111111111111113..',
  '..3121113333331111111111111113..',
  '..3111111111111111111111111113..',
  '..31211a1144444111111111111113..',
  '..3121111111111111111111111113..',
  '..3121114444333111111111111113..',
  '..3111111111111111111111111113..',
  '..3222222222222222222222222223..',
  '..311a111111111111111111111113..',
  '..3111111111111111111111111113..',
  '..32a2333332222222222223333223..',
  '..4333333333333333333333333334..',
  '................................',
  '................................',
];

type Run = {x: number; y: number; width: number};
type ToneGroup = {tone: Tone; runs: Run[]};

function groupRuns(grid: string[]): ToneGroup[] {
  const groups = new Map<string, Run[]>();
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const cell = row[x];
      if (cell === '.') {
        x += 1;
        continue;
      }
      let width = 1;
      while (row[x + width] === cell) width += 1;
      const runs = groups.get(cell) ?? [];
      runs.push({x, y, width});
      groups.set(cell, runs);
      x += width;
    }
  });
  return [...groups].map(([cell, runs]) => ({tone: TONES[cell], runs}));
}

const TGRAT_GROUPS = groupRuns(TGRAT_ART);
const SITE_GROUPS = groupRuns(SITE_ART);
const GENERIC_GROUPS = groupRuns(GENERIC_ART);

function artFor(title: string): ToneGroup[] {
  const key = title.toLowerCase();
  if (key.includes('tgrat')) return TGRAT_GROUPS;
  if (key.includes('xyecoder')) return SITE_GROUPS;
  return GENERIC_GROUPS;
}

export function ProjectCover({title, className = ''}: {title: string; className?: string}) {
  return (
    <svg
      viewBox="0 0 32 24"
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
    >
      {artFor(title).map(({tone, runs}, index) => (
        <g
          key={index}
          fill="currentColor"
          opacity={tone.opacity}
          className={tone.accent ? 'text-brand-400' : undefined}
        >
          {runs.map((run) => (
            <rect key={`${run.x}-${run.y}`} x={run.x} y={run.y} width={run.width} height={1} />
          ))}
        </g>
      ))}
    </svg>
  );
}
