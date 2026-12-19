'use client';

import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {FaGithub} from 'react-icons/fa';
import {ArrowUpRight, Globe, Mail, MessageCircle, Send} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {WorldClock} from '@/components/world-clock';
import {trackEvent} from '@/lib/analytics';
import {useMotion} from '@/hooks/use-motion';

const linkClass =
  'group inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.02em] text-white/55 transition-colors hover:text-brand-400';

export function Footer() {
  const t = useTranslations('footer');
  const {durationScale} = useMotion();
  const host = new URL(siteConfig.url).host;
  const commit = process.env.NEXT_PUBLIC_COMMIT_SHA;
  const hasCommit = !!commit && /^[0-9a-f]{7,40}$/i.test(commit);

  return (
    <footer id="contact" className="relative border-t border-white/10 pt-20 md:pt-28">
      <div className="shell">
        <motion.div
          initial={{opacity: 0}}
          whileInView={{opacity: 1}}
          viewport={{once: true, margin: '0px 0px 80px 0px'}}
          transition={{duration: 0.3 * durationScale}}
        >
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <h2 className="display max-w-3xl text-[clamp(2.4rem,7vw,5.4rem)]">{t('cta')}</h2>
            <a
              href={siteConfig.social.telegram}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('cta_click', {location: 'footer', type: 'telegram'})}
              className="group inline-flex h-11 shrink-0 items-center gap-2 bg-brand-400 px-5 font-mono text-[11px] tracking-[0.04em] text-black transition-colors hover:bg-brand-300"
            >
              {t('ctaButton')}
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </div>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-white/50">{t('ctaDescription')}</p>

          <div className="mt-16 grid gap-10 border-t border-white/10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-lg font-semibold text-white/85">{siteConfig.alias}</p>
              <p className="mt-1 font-mono text-[11px] text-white/45">{siteConfig.title}</p>
              <p className="font-mono text-[11px] text-white/30">{host}</p>
            </div>

            <div>
              <p className="label mb-4">{t('elsewhere')}</p>
              <div className="flex flex-col items-start gap-2.5">
                <a
                  href={siteConfig.social.telegramChannel}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                  onClick={() => trackEvent('social_click', {platform: 'telegram_channel'})}
                >
                  <Send size={12} />
                  Telegram
                </a>
                <a
                  href={siteConfig.social.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                  onClick={() => trackEvent('social_click', {platform: 'telegram'})}
                >
                  <MessageCircle size={12} />
                  {t('dmLabel')}
                </a>
                <a
                  href={`mailto:${siteConfig.email}`}
                  className={linkClass}
                  onClick={() => trackEvent('cta_click', {location: 'footer', type: 'email'})}
                >
                  <Mail size={12} />
                  {siteConfig.email}
                </a>
                <a
                  href={siteConfig.social.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                  onClick={() => trackEvent('social_click', {platform: 'github'})}
                >
                  <FaGithub size={12} />
                  GitHub
                </a>
                <a href={siteConfig.url} className={linkClass}>
                  <Globe size={12} />
                  {host}
                </a>
              </div>
            </div>

            <div>
              <p className="label mb-4">{t('channelTitle')}</p>
              <a
                href={siteConfig.social.telegramChannel}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 font-mono text-sm text-white/75 transition-colors hover:text-brand-400"
              >
                @xyecoderaexe
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <p className="mt-2 text-xs leading-relaxed text-white/40">{t('channelDescription')}</p>
              <a
                href={siteConfig.social.telegramChannel}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] tracking-[0.02em] text-brand-400 hover:text-brand-300"
              >
                {t('channelCta')}
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>

            <div>
              <p className="label mb-4">time</p>
              <WorldClock />
            </div>
          </div>

          <div className="mt-14 flex flex-col gap-3 border-t border-white/10 py-6 font-mono text-[10px] tracking-[0.04em] text-white/40 sm:flex-row sm:items-center sm:justify-between">
            <p>{t('copyright', {year: new Date().getFullYear()})}</p>
            <p className="max-w-md normal-case tracking-normal text-white/40 sm:text-right">{t('builtWith')}</p>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/[0.06] py-4 font-mono text-[10px] text-white/30 sm:flex-row sm:items-center sm:justify-between">
            <p className="cursor-default select-all">{hasCommit ? `build ${commit}` : ''}</p>
            <p className="hidden select-none [@media(hover:hover)_and_(pointer:fine)]:block">
              {t.rich('shortcutHint', {
                kbd: (chunks) => (
                  <kbd className="mx-0.5 rounded border border-white/10 px-1.5 py-0.5 text-white/45">{chunks}</kbd>
                ),
              })}
            </p>
          </div>
        </motion.div>
      </div>
    </footer>
  );
}
