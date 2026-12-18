'use client';

import {useTranslations} from 'next-intl';
import {motion, useMotionValue, useSpring, useTransform} from 'framer-motion';
import {useRef} from 'react';
import {Button} from '@/components/ui/button';
import {ArrowUpRight} from 'lucide-react';
import {SectionHeading} from '@/components/ui/section-heading';
import {PixelCat} from '@/components/pixel-cat';
import {siteConfig} from '@/config/site';

function Portrait() {
  const ref = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [6, -6]), {
    stiffness: 200,
    damping: 30,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), {
    stiffness: 200,
    damping: 30,
  });

  function handleMouseMove(e: React.MouseEvent) {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function handleMouseLeave() {
    mouseX.set(0);
    mouseY.set(0);
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{rotateX, rotateY, transformStyle: 'preserve-3d'}}
      className="relative w-56 sm:w-64 md:w-[300px] aspect-[4/5] mx-auto"
      initial={{opacity: 0, y: 16}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '-50px'}}
      transition={{duration: 0.5}}
    >
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(var(--accent-rgb),0.18),transparent_70%)] blur-2xl" />

      <div data-comment="" className="relative w-full h-full rounded-2xl overflow-hidden border border-white/10 bg-[#080808] flex items-center justify-center p-8">
        <div aria-hidden className="absolute inset-0 dot-grid opacity-50" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(16,185,129,0.14),transparent_65%)]" />
        <PixelCat className="relative w-full max-w-[230px]" />
      </div>
    </motion.div>
  );
}

export function About() {
  const t = useTranslations('about');

  return (
    <section id="about" className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <SectionHeading title={t('heading')} />

        <div className="grid md:grid-cols-[minmax(0,1fr)_auto] gap-10 md:gap-12 lg:gap-20 items-center">
          <div className="order-2 md:order-1 space-y-6 min-w-0">
            {(['p1', 'p2', 'p3'] as const).map((key, i) => (
              <motion.p
                key={key}
                initial={{opacity: 0, y: 12}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, margin: '-50px'}}
                transition={{duration: 0.4, delay: 0.1 + i * 0.1}}
                className={
                  i === 0
                    ? 'text-xl md:text-2xl text-white/85 leading-snug'
                    : 'text-base md:text-lg text-white/55 leading-relaxed'
                }
              >
                {t(key)}
              </motion.p>
            ))}

            <motion.div
              className="flex flex-wrap gap-2 pt-1"
              initial={{opacity: 0, y: 10}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true}}
              transition={{delay: 0.3}}
            >
              {(['interestSystems', 'interestOs', 'interestNetworks', 'interestSecurity', 'interestWeb'] as const).map(
                (key) => (
                  <span
                    key={key}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-white/55"
                  >
                    {t(key)}
                  </span>
                ),
              )}
            </motion.div>

            <motion.div
              className="pt-2"
              initial={{opacity: 0, y: 10}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true}}
              transition={{delay: 0.4}}
            >
              <Button
                asChild
                className="bg-brand-500 hover:bg-brand-600 text-black font-semibold gap-1.5"
              >
                <a href={siteConfig.social.github} target="_blank" rel="noopener noreferrer">
                  {t('cta')}
                  <ArrowUpRight className="w-4 h-4 rtl:rotate-[-90deg]" />
                </a>
              </Button>
            </motion.div>
          </div>

          <div className="order-1 md:order-2">
            <Portrait />
          </div>
        </div>
      </div>
    </section>
  );
}
