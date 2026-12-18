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
    <section className="relative overflow-hidden pt-16 md:pt-20">
      <DitherPlanet className="absolute inset-0 h-full w-full pointer-events-none" />

      <div className="shell relative z-10">
        <div className="grid items-start gap-10 pb-10 pt-10 lg:grid-cols-12 lg:gap-8 lg:pb-16 lg:pt-16">
          <div className="lg:col-span-7">
            <div className="kicker flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 bg-brand-400" />
                {t('status')}
              </span>
              <span className="h-px w-8 bg-white/20" />
              <span>{t('tagline')}</span>
            </div>

            <h1 className="display mt-7 text-[clamp(2.8rem,8vw,6.4rem)] md:mt-9">
              <span className="block">{t('headline1')}</span>
              <span className="block text-white/35">{t('headline2')}</span>
              <span className="block">{t('headline3')}</span>
              <span className="block text-brand-400">{t('headline4')}</span>
            </h1>

            <p className="mt-7 max-w-md text-sm leading-relaxed text-white/55 sm:text-base md:mt-9">{t('offer')}</p>

            <div className="mt-7 flex flex-wrap items-center gap-3 md:mt-9">
              <a
                href="#projects"
                onClick={() => trackEvent('cta_click', {location: 'hero', type: 'projects'})}
                className="group inline-flex h-10 items-center gap-2 border border-brand-400/40 bg-brand-400/10 px-4 font-mono text-[11px] uppercase tracking-[0.18em] text-brand-300 transition-colors hover:bg-brand-400 hover:text-black"
              >
                {t('cta')}
                <ArrowDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
              </a>
              <a
                href={siteConfig.social.github}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('cta_click', {location: 'hero', type: 'github'})}
                className="inline-flex h-10 items-center gap-2 border border-white/15 px-4 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60 transition-colors hover:border-white/35 hover:text-white"
              >
                <FaGithub className="h-3.5 w-3.5" />
                GitHub
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 lg:pt-14">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-white/30">
              <span>~/terminal</span>
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-1 bg-brand-400" />
                live
              </span>
            </div>
            <Terminal lines={terminalLines} className="max-w-none" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-4 font-mono text-[10px] uppercase tracking-[0.2em] text-white/30">
          <span>xyecoder.ru</span>
          <span className="hidden sm:block">C# / C++ / .NET / Linux</span>
          <span className="flex items-center gap-2">
            <span className="h-1 w-1 bg-brand-400" />
            {t('scroll')}
            <ArrowDown className="h-3 w-3" />
          </span>
        </div>
      </div>
    </section>
  );
}
