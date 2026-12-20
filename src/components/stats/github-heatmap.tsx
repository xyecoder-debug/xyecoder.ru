'use client';

import {useEffect, useMemo, useState, useRef, type MouseEvent} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import dayjs from 'dayjs';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';
import {ChartTooltip} from '@/components/ui/chart-tooltip';
import {EmberShower, useEmberShower} from '@/components/ui/ember-shower';
import {formatDate, formatWeekdayDate} from '@/lib/format';
import {useMotion} from '@/hooks/use-motion';

type GitHubHeatmapProps = {
  contributions: number[][];
  totalContributions: number;
  busiestDay: {date: string; count: number};
  memberSince: string;
  /** Last date present in the contribution data; anchors the pre-hydration grid. */
  dataEnd?: string;
};

type TooltipData = {
  date: string;
  count: number;
  x: number;
  y: number;
};

const WEEKS = 52;
// Narrow cards show a readable window instead of shrinking 52 weeks to 2px cells.
const COMPACT_WEEKS = 18;
const MEDIUM_WEEKS = 26;
const DAYS = 7;
const BLOCK = 12;
const GAP = 3;
const LABEL_TOP = 14;
const LABEL_LEFT = 24;
// Keep month labels from colliding ("дек.янв.") on dense layouts.
const MIN_LABEL_WEEKS = 4;

// One hue, theme-aware through --signal, with alpha carrying the intensity.
const LEVEL_OPACITY = [1, 0.18, 0.26, 0.36, 0.46, 0.56, 0.66, 0.76, 0.85, 0.93, 1];

// Fallback anchor when there is no contribution data at all. The real first pass
// is anchored to the data's own end date (see dataEnd).
const STABLE_TODAY = '2025-01-05';

function countToLevel(count: number): number {
  if (count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  if (count <= 14) return 4;
  if (count <= 19) return 5;
  if (count <= 29) return 6;
  if (count <= 39) return 7;
  if (count <= 54) return 8;
  if (count <= 74) return 9;
  return 10;
}

export function GitHubHeatmap({contributions, totalContributions, busiestDay, memberSince, dataEnd}: GitHubHeatmapProps) {
  const t = useTranslations('stats');
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [visibleWeeks, setVisibleWeeks] = useState(WEEKS);
  const {durationScale} = useMotion();
  const {embers, trigger: triggerEmbers} = useEmberShower(20);

  // Two-pass render: null until mounted keeps SSR and the hydration render on
  // the same deterministic grid (anchored to the data, not the clock), then the
  // visitor's date takes over in an ordinary update.
  const [todayIso, setTodayIso] = useState<string | null>(null);

  useEffect(() => {
    setTodayIso(dayjs().format('YYYY-MM-DD'));
  }, []);

  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width <= 0) return;
      setVisibleWeeks(width < 400 ? COMPACT_WEEKS : width < 600 ? MEDIUM_WEEKS : WEEKS);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const grid = useMemo(() => {
    const today = dayjs(todayIso ?? dataEnd ?? STABLE_TODAY);
    const todayDow = today.day();
    const end = today.add(6 - todayDow, 'day');
    const start = end.subtract(visibleWeeks * 7 - 1, 'day');

    const weeks = contributions.slice(-visibleWeeks);
    const cells: Array<{week: number; day: number; level: number; date: string; count: number}> = [];

    for (let w = 0; w < weeks.length; w++) {
      for (let d = 0; d < weeks[w].length && d < DAYS; d++) {
        const date = start.add(w * 7 + d, 'day');
        if (date.isAfter(today, 'day')) continue;
        const count = weeks[w][d];
        cells.push({week: w, day: d, level: countToLevel(count), date: date.format('YYYY-MM-DD'), count});
      }
    }

    return cells;
  }, [contributions, todayIso, dataEnd, visibleWeeks]);

  const svgWidth = LABEL_LEFT + visibleWeeks * (BLOCK + GAP) - GAP;
  const svgHeight = LABEL_TOP + DAYS * (BLOCK + GAP) - GAP;

  const monthLabels = useMemo(() => {
    const labels: {week: number; name: string}[] = [];
    let lastMonth = -1;
    let lastWeek = -MIN_LABEL_WEEKS;
    for (let w = 0; w < visibleWeeks; w++) {
      const cell = grid.find((c) => c.week === w);
      if (!cell) continue;
      const month = Number(cell.date.slice(5, 7));
      if (month === lastMonth || w - lastWeek < MIN_LABEL_WEEKS) continue;
      labels.push({
        week: w,
        name: new Intl.DateTimeFormat(locale, {month: 'short', timeZone: 'UTC'}).format(new Date(`${cell.date}T00:00:00Z`)),
      });
      lastMonth = month;
      lastWeek = w;
    }
    return labels;
  }, [grid, locale, visibleWeeks]);

  const weekdayLabels = useMemo(
    () =>
      [1, 3, 5].map((day) => ({
        day,
        name: new Intl.DateTimeFormat(locale, {weekday: 'short', timeZone: 'UTC'}).format(new Date(Date.UTC(2024, 0, 7 + day))),
      })),
    [locale],
  );

  function handleMouseEnter(e: MouseEvent<SVGRectElement>, cell: {date: string; count: number}) {
    const container = containerRef.current;
    if (!container) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setTooltip({
      date: cell.date,
      count: cell.count,
      x: rect.left + rect.width / 2 - containerRect.left,
      y: rect.top - containerRect.top,
    });
    if (cell.date === busiestDay.date) {
      triggerEmbers(rect);
    }
  }

  return (
    <AnimatedReveal className="h-full">
      <StatCard ref={containerRef} className="relative overflow-visible">
        <EmberShower embers={embers} />
        <div className="mb-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">{t('contributions')}</span>
          <span className="text-xs text-white/55">
            · {t('last365', {count: totalContributions})}
            {busiestDay.count > 0 && <> · {t('peak', {count: busiestDay.count, date: formatDate(busiestDay.date, locale)})}</>}
            {memberSince && <> · {t('since', {year: new Date(memberSince).getFullYear()})}</>}
          </span>
        </div>

        <motion.div
          initial={{clipPath: 'inset(0 100% 0 0)'}}
          whileInView={{clipPath: 'inset(0 0 0 0)'}}
          viewport={{once: true, margin: '0px 0px -10% 0px'}}
          transition={{duration: 1 * durationScale, ease: [0.16, 1, 0.3, 1]}}
        >
          <div ref={plotRef}>
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto text-white/30"
              role="img"
              aria-label={t('heatmapAria', {count: totalContributions})}
              data-no-follower
              onMouseLeave={() => setTooltip(null)}
            >
              {monthLabels.map((label) => (
                <text
                  key={`${label.week}-${label.name}`}
                  x={LABEL_LEFT + label.week * (BLOCK + GAP)}
                  y={9}
                  fill="currentColor"
                  fontSize={8}
                  fontFamily="monospace"
                >
                  {label.name}
                </text>
              ))}
              {weekdayLabels.map((label) => (
                <text
                  key={label.day}
                  x={0}
                  y={LABEL_TOP + label.day * (BLOCK + GAP) + BLOCK - 2}
                  fill="currentColor"
                  fontSize={8}
                  fontFamily="monospace"
                >
                  {label.name}
                </text>
              ))}
              {grid.map((cell) => {
                const isBusiest = cell.date === busiestDay.date;
                return (
                  <rect
                    key={cell.date}
                    x={LABEL_LEFT + cell.week * (BLOCK + GAP)}
                    y={LABEL_TOP + cell.day * (BLOCK + GAP)}
                    width={BLOCK}
                    height={BLOCK}
                    rx={2}
                    opacity={cell.level === 0 ? 1 : LEVEL_OPACITY[cell.level]}
                    style={{
                      fill: cell.level === 0 ? 'var(--hairline)' : 'var(--signal)',
                      ...(isBusiest ? {filter: 'drop-shadow(0 0 4px rgba(16,185,129,0.6))'} : null),
                    }}
                    className={`heat-cell ${isBusiest ? 'animate-pulse cursor-pointer' : ''}`}
                    onMouseEnter={(e) => handleMouseEnter(e, cell)}
                    onPointerDown={(e) => {
                      handleMouseEnter(e, cell);
                      window.setTimeout(() => setTooltip(null), 2500);
                    }}
                  />
                );
              })}
            </svg>
          </div>
        </motion.div>

        <ChartTooltip x={tooltip?.x ?? 0} y={tooltip?.y ?? 0} visible={!!tooltip}>
          <span className="text-white/90 font-medium">{t('contributionCount', {count: tooltip?.count ?? 0})}</span>
          <span className="text-white/60 ml-1.5">{tooltip ? formatWeekdayDate(tooltip.date, locale) : ''}</span>
        </ChartTooltip>
      </StatCard>
    </AnimatedReveal>
  );
}
