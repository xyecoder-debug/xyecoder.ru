'use client';

import {useTranslations} from 'next-intl';
import {Terminal} from '@/components/terminal';
import {FaGithub} from 'react-icons/fa';
import {ArrowDown, ArrowUpRight} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {trackEvent} from '@/lib/analytics';

export function Hero() {
  const t = useTranslations('hero');

  const terminalLines = [
    {type: 'command' as const, text: t('command1')},
    {type: 'response' as const, text: t('response1')},
    {type: 'command' as const, text: t('command2')},
    {type: 'response' as const, text: t('response2')},
    {type: 'command' as const, text: t('command3')},
    {type: 'response' as const, text: t('response3')},
    {type: 'command' as const, text: t('command4')},
    {type: 'response' as const, text: t('response4')},
  ];

  return (
    <section className="relative overflow-hidden pt-24 md:pt-28 lg:pt-32">
      <div className="shell relative z-10 pb-12 md:pb-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-x-10">
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
              <span className="inline-flex items-center gap-2">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-400" />
                </span>
                {t('status')}
              </span>
              <span className="text-white/20">/</span>
              <span>{t('tagline')}</span>
            </div>

            <h1 className="mt-6 text-[clamp(2.7rem,6.4vw,4.3rem)] font-semibold leading-[0.95] tracking-[-0.03em]">
              {siteConfig.alias}
              <span className="animate-blink text-brand-400">_</span>
            </h1>

            <p className="mt-5 max-w-md text-[15px] leading-[1.7] text-white/85 sm:text-base">
              {t('headline1')} {t('headline2')} {t('headline3')} {t('headline4')}
            </p>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/65">{t('offer')}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#projects"
                onClick={() => trackEvent('cta_click', {location: 'hero', type: 'projects'})}
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-brand-400 px-5 font-mono text-[11px] tracking-[0.08em] text-black transition-all duration-300 hover:bg-brand-300 hover:shadow-[0_0_32px_-6px_rgba(16,185,129,0.55)]"
              >
                {t('cta')}
                <ArrowDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
              </a>
              <a
                href={siteConfig.social.github}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('cta_click', {location: 'hero', type: 'github'})}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-5 font-mono text-[11px] tracking-[0.08em] text-white/65 transition-colors hover:border-white/35 hover:text-white"
              >
                <FaGithub className="h-3.5 w-3.5" />
                GitHub
              </a>
              <a
                href="#about"
                className="group inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-mono text-[11px] tracking-[0.06em] text-white/45 transition-colors hover:text-white/80"
              >
                {t('scroll')}
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Terminal lines={terminalLines} className="max-w-none" />
          </div>
        </div>
      </div>
    </section>
  );
}
