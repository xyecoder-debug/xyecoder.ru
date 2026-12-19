'use client';

import {useTranslations} from 'next-intl';
import {Terminal} from '@/components/terminal';
import {DitherPlanet} from '@/components/dither-planet';
import {FaGithub} from 'react-icons/fa';
import {ArrowDown} from 'lucide-react';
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
    <section className="relative overflow-hidden pt-24 md:pt-28">
      <DitherPlanet className="absolute inset-0 h-full w-full pointer-events-none" />

      <div className="shell relative z-10 pb-12 md:pb-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-white/50">
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400 animate-pulse" />
                {t('status')}
              </span>
              <span className="text-white/25">/</span>
              <span>{t('tagline')}</span>
            </div>

            <h1 className="mt-5 text-[clamp(2.1rem,4.6vw,3.7rem)] font-semibold leading-[1.02] tracking-[-0.04em]">
              <span className="block">{t('headline1')}</span>
              <span className="block text-white/40">{t('headline2')}</span>
              <span className="block">{t('headline3')}</span>
              <span className="block text-brand-400">{t('headline4')}</span>
            </h1>

            <p className="mt-5 max-w-md text-sm leading-relaxed text-white/70 sm:text-base">{t('offer')}</p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#projects"
                onClick={() => trackEvent('cta_click', {location: 'hero', type: 'projects'})}
                className="group inline-flex h-10 items-center gap-2 border border-brand-400/40 bg-brand-400/10 px-4 font-mono text-[11px] tracking-[0.08em] text-brand-300 transition-colors hover:bg-brand-400 hover:text-black"
              >
                {t('cta')}
                <ArrowDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
              </a>
              <a
                href={siteConfig.social.github}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('cta_click', {location: 'hero', type: 'github'})}
                className="inline-flex h-10 items-center gap-2 border border-white/15 px-4 font-mono text-[11px] tracking-[0.08em] text-white/65 transition-colors hover:border-white/35 hover:text-white"
              >
                <FaGithub className="h-3.5 w-3.5" />
                GitHub
              </a>
            </div>

            <div className="mt-8">
              <Terminal lines={terminalLines} className="max-w-none" />
            </div>
          </div>

          <div className="hidden lg:col-span-6 lg:block" aria-hidden />
        </div>
      </div>
    </section>
  );
}
