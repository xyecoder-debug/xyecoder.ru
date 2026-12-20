'use client';

import {useTranslations} from 'next-intl';
import {ArrowUpRight} from 'lucide-react';
import {SectionHeading} from '@/components/ui/section-heading';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {PixelCat} from '@/components/pixel-cat';
import {Parallax} from '@/components/parallax';
import {siteConfig} from '@/config/site';

const interests = ['interestSystems', 'interestOs', 'interestNetworks', 'interestSecurity', 'interestWeb'] as const;

export function About() {
  const t = useTranslations('about');

  return (
    <section id="about" className="relative isolate py-14 md:py-20">
      <div className="shell relative z-10">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid gap-14 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <AnimatedReveal>
              <p className="max-w-xl text-xl leading-[1.35] tracking-[-0.01em] text-white/85 sm:text-2xl md:text-3xl">
                {t('p1')}
              </p>
            </AnimatedReveal>

            <div className="mt-10 grid gap-6 border-t border-white/10 pt-8 sm:grid-cols-2">
              <AnimatedReveal delay={0.05}>
                <p className="text-sm leading-relaxed text-white/50">{t('p2')}</p>
              </AnimatedReveal>
              <AnimatedReveal delay={0.1}>
                <p className="text-sm leading-relaxed text-white/50">{t('p3')}</p>
              </AnimatedReveal>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2 font-mono text-[10px] text-white/40">
              {interests.map((key, i) => (
                <AnimatedReveal key={key} className="inline-flex" variant="scale" delay={i * 0.04}>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 transition-colors hover:border-white/20 hover:text-white/60">
                    <span className="text-brand-400/60">/</span>
                    {t(key)}
                  </span>
                </AnimatedReveal>
              ))}
            </div>

            <AnimatedReveal delay={0.05}>
              <a
                href={siteConfig.social.github}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-10 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-mono text-[11px] tracking-[0.02em] text-white/70 transition-[border-color,color,transform] duration-300 hover:border-brand-400/50 hover:text-brand-400 active:scale-[0.97]"
              >
                {t('cta')}
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </AnimatedReveal>
          </div>

          <div className="lg:col-span-5">
            <div className="mt-3 lg:sticky lg:top-24 lg:mt-8">
              <AnimatedReveal variant="scale">
                <Parallax speed={0.05}>
                  <div className="relative mx-auto w-[240px] sm:w-[280px] md:w-[320px]">
                    <PixelCat />
                  </div>
                </Parallax>
              </AnimatedReveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
