// Project covers. A project with a captured preview shows a real miniature of
// its interface; every other project gets a typographic specimen plate
// (wordmark/monogram, index, language, hairline grid) instead of a fabricated
// screenshot. All colors come from theme tokens, so both themes read the same.

import type {Project} from '@/lib/data';

type Variant = 'thumb' | 'preview';

type ProjectCoverProps = {
  project: Project;
  index?: number;
  variant?: Variant;
  className?: string;
};

const GRID_TILE: Record<Variant, number> = {thumb: 10, preview: 22};

// Short titles stay whole; long repository names collapse to their initials so
// the plate never overflows.
function displayMark(title: string): string {
  const cleaned = title.trim();
  if (cleaned.length <= 8) return cleaned.toUpperCase();
  const words = cleaned.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const initials = words.map((word) => word[0]).join('').slice(0, 2);
  return (initials || cleaned.slice(0, 2)).toUpperCase();
}

// The plate is used at 96x64 and at ~4/3 of a column, so the wordmark is sized
// against the container itself: width scales with the character count, height
// is capped so a monogram never outgrows the plate.
function wordmarkSize(mark: string, variant: Variant): string {
  const chars = Math.max(mark.length, 1);
  const widthCap = Math.min(78 / (chars * 0.6), 62);
  const heightCap = variant === 'thumb' ? 40 : 48;
  return `min(${widthCap.toFixed(1)}cqw, ${heightCap}cqh)`;
}

export function ProjectCover({project, index, variant = 'preview', className = ''}: ProjectCoverProps) {
  if (project.preview) {
    return (
      <div className={`relative h-full w-full overflow-hidden bg-surface-1 ${className}`}>
        <img
          src={project.preview}
          alt=""
          width={640}
          height={480}
          // The full preview swaps in under the pointer, so it must already be
          // decoded: eager there, lazy for the mobile list thumbnails.
          loading={variant === 'thumb' ? 'lazy' : 'eager'}
          decoding="async"
          draggable={false}
          className={`h-full w-full object-cover ${
            variant === 'thumb' ? 'object-top' : 'object-center'
          }`}
        />
        <span aria-hidden className="pointer-events-none absolute inset-0 border border-hairline" />
      </div>
    );
  }

  const thumb = variant === 'thumb';
  const mark = displayMark(project.title);
  const order = typeof index === 'number' ? String(index + 1).padStart(2, '0') : null;
  const language = project.language ?? 'code';
  const extras = project.tech.filter((tech) => tech !== project.language);
  const caption = mark === project.title.toUpperCase() ? extras.slice(0, 2).join(' · ') || project.date : project.title;
  const stats = project.github
    ? [`★ ${project.stars}`, `⑂ ${project.forks}`]
    : project.date
      ? [project.date]
      : [];

  return (
    <div
      aria-hidden
      className={`relative h-full w-full overflow-hidden bg-surface-1 ${className}`}
      style={{containerType: 'size'}}
    >
      {/* hairline grid, fading away from the wordmark */}
      <span
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--hairline) 1px, transparent 1px), linear-gradient(to bottom, var(--hairline) 1px, transparent 1px)',
          backgroundSize: `${GRID_TILE[variant]}px ${GRID_TILE[variant]}px`,
          WebkitMaskImage: 'radial-gradient(140% 110% at 18% 8%, #000 12%, transparent 76%)',
          maskImage: 'radial-gradient(140% 110% at 18% 8%, #000 12%, transparent 76%)',
        }}
      />
      {/* hairline texture */}
      <span
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage: 'repeating-linear-gradient(to bottom, var(--hairline) 0 1px, transparent 1px 4px)',
        }}
      />
      {/* signal glow */}
      <span
        className="absolute -top-1/4 right-0 h-3/4 w-3/4"
        style={{background: 'radial-gradient(circle at 70% 20%, var(--signal-glow), transparent 70%)'}}
      />

      <div className={`relative flex h-full flex-col ${thumb ? 'gap-1 p-2' : 'p-5'}`}>
        <div className="flex items-start justify-between gap-2 font-mono uppercase">
          {order && (
            <span
              className={`leading-none text-signal ${
                thumb ? 'text-[8px]' : 'text-[10px] tracking-[0.3em]'
              }`}
            >
              {order}
            </span>
          )}
          <span
            className={`truncate leading-none text-ink-3 ${
              thumb ? 'text-[8px]' : 'text-[10px] tracking-[0.18em]'
            }`}
          >
            {language}
          </span>
        </div>

        <div className="mt-auto min-w-0">
          <p
            className="font-sans uppercase leading-[0.78] tracking-[-0.01em] text-ink-1"
            style={{fontSize: wordmarkSize(mark, variant)}}
          >
            {mark}
          </p>
          <span aria-hidden className={`block bg-signal ${thumb ? 'mt-1 h-0.5 w-5' : 'mt-3 h-1 w-14'}`} />
          {!thumb && (
            <div className="mt-2.5 flex items-center gap-3 border-t border-hairline pt-2.5 font-mono text-[10px] leading-none text-ink-3">
              <span className="min-w-0 truncate">{caption}</span>
              {stats.length > 0 && (
                <span className="ml-auto flex shrink-0 items-center gap-3 text-ink-2">
                  {stats.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
