function hash(text: string) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic pixel emblem per project title: mirrored, so every project
// gets its own symmetric mark without shipping any extra image.
export function ProjectCover({title, className = ''}: {title: string; className?: string}) {
  const cols = 24;
  const rows = 14;
  const random = mulberry32(hash(title));
  const cells: {x: number; y: number; o: number}[] = [];

  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols / 2; x++) {
      const value = random();
      if (value > 0.63) {
        const o = 0.18 + value * 0.55;
        cells.push({x, y, o});
        cells.push({x: cols - 1 - x, y, o});
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${cols} ${rows}`}
      aria-hidden
      className={className}
      shapeRendering="crispEdges"
    >
      {cells.map((cell, i) => (
        <rect key={i} x={cell.x} y={cell.y} width="1" height="1" fill="currentColor" opacity={cell.o} />
      ))}
    </svg>
  );
}
