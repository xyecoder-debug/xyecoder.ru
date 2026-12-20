'use client';

import {useState, useRef, type MouseEvent} from 'react';
import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import type {GitHubLanguage} from '@/data/stats-types';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';
import {ChartTooltip} from '@/components/ui/chart-tooltip';
import {useMotion} from '@/hooks/use-motion';

type TooltipData = {
  name: string;
  percentage: number;
  color: string;
  x: number;
  y: number;
};

// The site is monochrome green, so language segments use a green scale
// instead of the clashing brand colors from GitHub.
const GREEN_SCALE = ['#34d399', '#10b981', '#059669', '#6ee7b7', '#047857', '#a7f3d0', '#065f46', '#0d9488'];
const swatch = (index: number) => GREEN_SCALE[index % GREEN_SCALE.length];

export function GitHubLanguages({languages}: {languages: GitHubLanguage[]}) {
  const t = useTranslations('stats');
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const {durationScale} = useMotion();

  function handleSegmentHover(e: MouseEvent<HTMLDivElement>, lang: GitHubLanguage, color: string) {
    const container = containerRef.current;
    if (!container) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setTooltip({
      name: lang.name,
      percentage: lang.percentage,
      color,
      x: rect.left + rect.width / 2 - containerRect.left,
      y: rect.top - containerRect.top,
    });
  }

  return (
    <AnimatedReveal className="h-full">
      <StatCard ref={containerRef} compact className="relative">
        <span className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">{t('languagesLabel')}</span>

        <div className="flex flex-1 flex-col justify-center gap-3">
          {languages.length === 0 ? (
            <p className="text-xs text-white/40">{t('languagesEmpty')}</p>
          ) : (
            <>
              <motion.div
                className="h-2 rounded-full overflow-hidden flex origin-left"
                data-no-follower
                onMouseLeave={() => setTooltip(null)}
                initial={{scaleX: 0}}
                whileInView={{scaleX: 1}}
                viewport={{once: true, margin: '0px 0px -10% 0px'}}
                transition={{duration: 0.8 * durationScale, ease: [0.16, 1, 0.3, 1]}}
              >
                {languages.map((lang, i) => (
                  <div
                    key={lang.name}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-opacity hover:opacity-80 cursor-default"
                    style={{width: `${lang.percentage}%`, backgroundColor: swatch(i)}}
                    onMouseEnter={(e) => handleSegmentHover(e, lang, swatch(i))}
                    onPointerDown={(e) => {
                      handleSegmentHover(e, lang, swatch(i));
                      window.setTimeout(() => setTooltip(null), 2500);
                    }}
                  />
                ))}
              </motion.div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                {languages.map((lang, i) => (
                  <div key={lang.name} className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{backgroundColor: swatch(i)}}
                    />
                    <span className="text-xs text-white/60 truncate">{lang.name}</span>
                    <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-white/55">{lang.percentage}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <ChartTooltip x={tooltip?.x ?? 0} y={tooltip?.y ?? 0} visible={!!tooltip}>
          <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{backgroundColor: tooltip?.color}} />
          <span className="text-white/90 font-medium">{tooltip?.name}</span>
          <span className="text-white/60 ml-1.5">{tooltip?.percentage}%</span>
        </ChartTooltip>
      </StatCard>
    </AnimatedReveal>
  );
}
