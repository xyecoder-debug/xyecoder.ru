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

// Deterministic monogram from the title: initials for multi-word titles,
// the first two characters for single words. No randomness at render time.
function monogram(title: string) {
  const words = title
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '·';
  const letters =
    words.length === 1
      ? [...words[0]].slice(0, 2)
      : [[...words[0]][0], [...words[1]][0]];
  return letters.join('').toUpperCase();
}

// Deterministic typographic emblem per project: a framed monogram with a
// measured rule. Theme-aware through currentColor, no extra assets.
export function ProjectCover({title, className = ''}: {title: string; className?: string}) {
  const random = mulberry32(hash(title));
  const mark = monogram(title);
  const accent = 1.1 + random() * 2.1;
  const tickCount = 3 + Math.floor(random() * 3);

  return (
    <svg viewBox="0 0 24 14" aria-hidden className={className}>
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="13"
        rx="1.2"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="0.25"
      />

      <path
        d="M2 3.4V2h1.4M22 3.4V2h-1.4M2 10.6V12h1.4M22 10.6V12h-1.4"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="0.28"
      />

      <text
        x="12"
        y="7"
        textAnchor="middle"
        dominantBaseline="central"
        className="font-mono"
        fontSize="5.4"
        fontWeight="600"
        letterSpacing="-0.45"
        fill="currentColor"
        fillOpacity="0.92"
      >
        {mark}
      </text>

      <line x1="8.6" y1="10.1" x2="15.4" y2="10.1" stroke="currentColor" strokeOpacity="0.3" strokeWidth="0.25" />
      <line
        x1="8.6"
        y1="10.1"
        x2={8.6 + accent}
        y2="10.1"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="0.25"
      />

      {Array.from({length: tickCount}, (_, i) => (
        <line
          key={i}
          x1={17.6 - i * 0.7}
          y1="2.2"
          x2={17.6 - i * 0.7}
          y2={i % 2 === 0 ? 3.1 : 2.7}
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="0.22"
        />
      ))}
    </svg>
  );
}
