'use client';

import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {FaGithub} from 'react-icons/fa';
import {ArrowUpRight, Globe, Mail, MessageCircle, Send} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {WorldClock} from '@/components/world-clock';
import {trackEvent} from '@/lib/analytics';

const linkClass = 'text-xs font-mono text-white/60 hover:text-brand-400 transition-colors';
const labelClass = 'text-xs font-mono uppercase tracking-widest text-white/50 mb-4';

export function Footer() {
  const t = useTranslations('footer');
  const host = new URL(siteConfig.url).host;

  return (
    <footer id="contact" className="relative py-20 px-4">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[1px] bg-gradient-to-r from-transparent via-brand-500/30 to-transparent" />

      <motion.div
        className="max-w-6xl mx-auto"
        initial={{opacity: 0}}
        whileInView={{opacity: 1}}
        viewport={{once: true}}
      >
        <div className="mb-14 flex flex-col items-center gap-5 text-center">
          <h2 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{t('cta')}</h2>
          <p className="max-w-xl text-base text-white/65 text-pretty">{t('ctaDescription')}</p>
          <a
            href={siteConfig.social.telegram}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('cta_click', {location: 'footer', type: 'telegram'})}
            className="mt-2 inline-flex h-11 items-center gap-2 rounded-md bg-brand-500 px-6 text-sm font-semibold text-black transition-colors hover:bg-brand-600"
          >
            {t('ctaButton')}
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        <a
          href={siteConfig.social.telegramChannel}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('social_click', {platform: 'telegram_channel'})}
          className="group relative mb-14 block overflow-hidden rounded-xl border border-brand-500/20 bg-gradient-to-br from-brand-500/[0.08] via-white/[0.02] to-cyan-500/[0.05] p-6 transition-colors duration-300 hover:border-brand-400/40"
        >
          <div
            aria-hidden
            className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-brand-500/10 blur-2xl transition-opacity duration-500 group-hover:opacity-80"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-400">
              <Send className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-sm font-semibold text-white">
                {t('channelTitle')} <span className="text-brand-400">@xyecoderaexe</span>
              </p>
              <p className="mt-1 text-sm text-white/55">{t('channelDescription')}</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md bg-brand-500 px-3.5 py-2 text-sm font-semibold text-black transition-colors group-hover:bg-brand-400 sm:self-auto">
              {t('channelCta')}
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
        </a>

        <div className="grid gap-10 sm:grid-cols-2 text-start">
          <div>
            <p className="text-base font-semibold text-white/80">{siteConfig.alias}</p>
            <p className="text-xs font-mono text-white/55 mt-1">{siteConfig.title}</p>
            <p className="text-xs font-mono text-white/40 mt-1">{host}</p>
          </div>

          <div>
            <p className={labelClass}>{t('elsewhere')}</p>
            <div className="flex flex-col items-start gap-2.5">
              <a
                href={siteConfig.social.telegramChannel}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} inline-flex items-center gap-2`}
                onClick={() => trackEvent('social_click', {platform: 'telegram_channel'})}
              >
                <Send size={14} />
                Telegram
              </a>
              <a
                href={siteConfig.social.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} inline-flex items-center gap-2`}
                onClick={() => trackEvent('social_click', {platform: 'telegram'})}
              >
                <MessageCircle size={14} />
                {t('dmLabel')}
              </a>
              <a
                href={`mailto:${siteConfig.email}`}
                className={`${linkClass} inline-flex items-center gap-2`}
                onClick={() => trackEvent('cta_click', {location: 'footer', type: 'email'})}
              >
                <Mail size={14} />
                {siteConfig.email}
              </a>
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
              <a href={siteConfig.url} className={`${linkClass} inline-flex items-center gap-2`}>
                <Globe size={14} />
                {host}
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
