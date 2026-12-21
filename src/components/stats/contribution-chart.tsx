'use client';

import {useEffect, useRef, useState, type MouseEvent} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {useCountUp} from '@/hooks/use-count-up';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';
import {ChartTooltip} from '@/components/ui/chart-tooltip';
import {SlotNumber} from '@/components/ui/slot-number';
import {formatCompact, formatShortDate, formatWeekdayDate} from '@/lib/format';
import {useMotion} from '@/hooks/use-motion';

const BAR_WIDTH = 8;
const BAR_GAP = 2;
const CHART_HEIGHT = 56;
const WINDOW_DAYS = 90;
const BAR_COLORS = ['rgba(128,128,128,0.14)', '#064e3b', '#047857', '#10B981', '#34d399'];

type Day = {date: string; count: number};

type TooltipData = {
  date: string;
  count: number;
  x: number;
  y: number;
};

function valueToLevel(value: number, max: number): number {
  if (value === 0) return 0;
  const ratio = value / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export function ContributionChart({days}: {days: Day[]}) {
  const t = useTranslations('stats');
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const {durationScale} = useMotion();

  function clearHideTimeout() {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
  }

  function scheduleHide() {
    clearHideTimeout();
    hideTimeoutRef.current = setTimeout(() => {
      setTooltip(null);
      setHoveredIndex(null);
      hideTimeoutRef.current = null;
    }, 2500);
  }

  useEffect(() => {
    return () => {
      clearHideTimeout();
    };
  }, []);

  const recent = days.slice(-WINDOW_DAYS);
  const recentTotal = recent.reduce((sum, day) => sum + day.count, 0);
  const {count, ref: countRef} = useCountUp(recentTotal);
  const maxCount = Math.max(...recent.map((d) => d.count), 1);
  const avgCount = recent.reduce((sum, d) => sum + d.count, 0) / Math.max(recent.length, 1);
  const activeDays = recent.filter((d) => d.count > 0).length;
  const bestDay = recent.reduce((best, d) => (d.count > best.count ? d : best), {date: '', count: 0});

  const svgWidth = recent.length * (BAR_WIDTH + BAR_GAP) - BAR_GAP;
  const avgY = CHART_HEIGHT - (avgCount / maxCount) * CHART_HEIGHT;

  function handleBarEnter(e: MouseEvent<SVGGElement>, day: Day, index: number) {
    const container = containerRef.current;
    if (!container) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setHoveredIndex(index);
    setTooltip({
      date: day.date,
      count: day.count,
      x: rect.left + rect.width / 2 - containerRect.left,
      y: rect.top - containerRect.top,
    });
    // On touch there is no reliable mouseleave, so auto-hide after a delay.
    if (e.type === 'pointerdown') {
      scheduleHide();
    } else {
      clearHideTimeout();
    }
  }

  const stats = [
    {label: t('activityDailyAvg'), value: formatCompact(Math.round(avgCount * 10) / 10)},
    {label: t('activityActiveDays'), value: `${activeDays}/${recent.length}`},
    {label: t('activityBestDay'), value: String(bestDay.count)},
  ];

  return (
    <AnimatedReveal ref={countRef} className="h-full">
      <StatCard ref={containerRef} compact className="relative">
        <div className="mb-3 flex items-baseline gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">{t('activityLabel')}</span>
          <span className="text-xs text-white/55">
            {t('last365Short')} · {t('avgLine')}
          </span>
        </div>

        <div className="mb-2 flex items-baseline gap-1">
          <span className="text-3xl font-bold text-brand-400 font-mono tabular-nums">
            <SlotNumber value={count.toLocaleString(locale)} label={t('activityLabel')} />
          </span>
          <span className="text-sm text-white/60">{t('activityTotal', {count: recentTotal})}</span>
        </div>

        <div className="flex-1 flex flex-col justify-center">
          <motion.div
            initial={{clipPath: 'inset(0 100% 0 0)'}}
            whileInView={{clipPath: 'inset(0 0 0 0)'}}
            viewport={{once: true, margin: '0px 0px -10% 0px'}}
            transition={{duration: 0.9 * durationScale, ease: [0.16, 1, 0.3, 1]}}
          >
          <svg
            viewBox={`0 0 ${svgWidth} ${CHART_HEIGHT}`}
            className="w-full h-auto"
            preserveAspectRatio="none"
            data-no-follower
            onMouseLeave={() => {
              clearHideTimeout();
              setTooltip(null);
              setHoveredIndex(null);
            }}
          >
            {avgCount > 0 && (
              <line
                x1={0}
                x2={svgWidth}
                y1={avgY}
                y2={avgY}
                className="stroke-[var(--hairline-strong)]"
                strokeWidth={1}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
            {recent.map((day, i) => {
              const barHeight = day.count > 0 ? Math.max((day.count / maxCount) * CHART_HEIGHT, 3) : 2;
              const level = valueToLevel(day.count, maxCount);
              const colX = i * (BAR_WIDTH + BAR_GAP);
              const isHovered = hoveredIndex === i;
              return (
                <g key={day.date} onMouseEnter={(e) => handleBarEnter(e, day, i)} onPointerDown={(e) => handleBarEnter(e, day, i)}>
                  <rect x={colX} y={0} width={BAR_WIDTH} height={CHART_HEIGHT} fill="transparent" />
                  <rect
                    x={colX}
                    y={CHART_HEIGHT - barHeight}
                    width={BAR_WIDTH}
                    height={barHeight}
                    rx={2}
                    fill={day.count > 0 ? BAR_COLORS[level] : BAR_COLORS[0]}
                    style={{
                      filter: isHovered ? 'brightness(1.4)' : undefined,
                      transition: 'filter 0.15s ease',
                    }}
                  />
                </g>
              );
            })}
          </svg>
          </motion.div>
          {recent.length > 0 && (
            <div className="flex justify-between mt-1 text-xs font-mono text-white/50" dir="ltr">
              <span>{formatShortDate(recent[0].date, locale)}</span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 border-t border-dashed border-white/30" />
                {t('avgLine')}
              </span>
              <span>{formatShortDate(recent[recent.length - 1].date, locale)}</span>
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-2.5 mt-2.5 border-t border-white/[0.06]">
          {stats.map((s) => (
            <div key={s.label} className="flex-1 text-center">
              <p className="font-mono text-sm font-semibold tabular-nums text-white/80">{s.value}</p>
              <p className="mt-0.5 font-mono text-[11px] tracking-[0.04em] text-white/55">{s.label}</p>
            </div>
          ))}
        </div>

        <ChartTooltip x={tooltip?.x ?? 0} y={tooltip?.y ?? 0} visible={!!tooltip}>
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-ink-1">
              {tooltip ? t('contributionCount', {count: tooltip.count}) : ''}
            </span>
            <span className="text-ink-2">{tooltip ? formatWeekdayDate(tooltip.date, locale) : ''}</span>
          </div>
        </ChartTooltip>
      </StatCard>
    </AnimatedReveal>
  );
}
