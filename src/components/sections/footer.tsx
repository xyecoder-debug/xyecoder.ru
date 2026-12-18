'use client';

import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {FaGithub} from 'react-icons/fa';
import {ArrowUpRight, Globe} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {WorldClock} from '@/components/world-clock';
import {trackEvent} from '@/lib/analytics';

const linkClass = 'text-xs font-mono text-white/60 hover:text-brand-400 transition-colors';
const labelClass = 'text-xs font-mono uppercase tracking-widest text-white/50 mb-4';

export function Footer() {
  const t = useTranslations('footer');

  return (
    <footer id="contact" className="relative py-20 px-4">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[1px] bg-gradient-to-r from-transparent via-brand-500/30 to-transparent" />

      <motion.div
        className="max-w-6xl mx-auto"
        initial={{opacity: 0}}
        whileInView={{opacity: 1}}
        viewport={{once: true}}
      >
        <div className="mb-20 flex flex-col items-center gap-5 text-center">
          <h2 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{t('cta')}</h2>
          <p className="max-w-xl text-base text-white/65 text-pretty">{t('ctaDescription')}</p>
          <a
            href={siteConfig.social.github}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('cta_click', {location: 'footer', type: 'github'})}
            className="mt-2 inline-flex h-11 items-center gap-2 rounded-md bg-brand-500 px-6 text-sm font-semibold text-black transition-colors hover:bg-brand-600"
          >
            {t('ctaButton')}
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 text-start">
          <div>
            <p className="text-base font-semibold text-white/80">{siteConfig.name}</p>
            <p className="text-xs font-mono text-white/55 mt-1">{siteConfig.title}</p>
            <p className="text-xs font-mono text-white/40 mt-1">{siteConfig.alias} · {new URL(siteConfig.url).host}</p>
          </div>

          <div>
            <p className={labelClass}>{t('elsewhere')}</p>
            <div className="flex flex-col items-start gap-2.5">
              <a
                href={siteConfig.social.github}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} inline-flex items-center gap-2`}
                onClick={() => trackEvent('social_click', {platform: 'github'})}
              >
                <FaGithub size={14} />
                GitHub
              </a>
              <a
                href={siteConfig.url}
                className={`${linkClass} inline-flex items-center gap-2`}
              >
                <Globe size={14} />
                {new URL(siteConfig.url).host}
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/5">
          <WorldClock />
        </div>

        <div className="mt-12 pt-8 border-t border-white/5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs font-mono text-white/45">
          <p data-comment="">{t('copyright', {year: new Date().getFullYear()})}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>{t('builtWith')}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-[10px] font-mono text-white/12">
          <p className="hover:text-white/30 transition-colors select-all cursor-default">
            {process.env.NEXT_PUBLIC_COMMIT_SHA}
          </p>
          <p className="hidden select-none [@media(hover:hover)_and_(pointer:fine)]:block">
            {t.rich('shortcutHint', {
              kbd: (chunks) => (
                <kbd className="px-1.5 py-0.5 mx-0.5 rounded border border-white/10 text-white/30">
                  {chunks}
                </kbd>
              ),
            })}
          </p>
        </div>
      </motion.div>
    </footer>
  );
}
