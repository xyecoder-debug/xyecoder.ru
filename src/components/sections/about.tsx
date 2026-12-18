'use client';

import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {ArrowUpRight} from 'lucide-react';
import {SectionHeading} from '@/components/ui/section-heading';
import {PixelCat} from '@/components/pixel-cat';
import {Parallax} from '@/components/parallax';
import {siteConfig} from '@/config/site';

const interests = ['interestSystems', 'interestOs', 'interestNetworks', 'interestSecurity', 'interestWeb'] as const;

export function About() {
  const t = useTranslations('about');

  return (
    <section id="about" className="relative py-16 md:py-24">
      <div className="shell">
        <SectionHeading index="01" title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid gap-14 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <motion.p
              initial={{opacity: 0, y: 14}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true, margin: '0px 0px 80px 0px'}}
              transition={{duration: 0.4}}
              className="max-w-xl text-xl leading-[1.35] tracking-[-0.01em] text-white/85 sm:text-2xl md:text-3xl"
            >
              {t('p1')}
            </motion.p>

            <div className="mt-10 grid gap-6 border-t border-white/10 pt-8 sm:grid-cols-2">
              <p className="text-sm leading-relaxed text-white/50">{t('p2')}</p>
              <p className="text-sm leading-relaxed text-white/50">{t('p3')}</p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] text-white/40">
              {interests.map((key) => (
                <span key={key} className="inline-flex items-center gap-2">
                  <span className="text-brand-400/60">/</span>
                  {t(key)}
                </span>
              ))}
            </div>

            <a
              href={siteConfig.social.github}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-10 inline-flex items-center gap-2 border-b border-white/20 pb-1 font-mono text-[11px] uppercase tracking-[0.18em] text-white/70 transition-colors hover:border-brand-400 hover:text-brand-400"
            >
              {t('cta')}
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </div>

          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <Parallax speed={0.05}>
                <div className="relative mx-auto w-[260px] sm:w-[300px] md:w-[340px] lg:w-[360px]">
                  <PixelCat />
                </div>
              </Parallax>
              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                <span>fig. 01</span>
                <span>sleeping process</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
