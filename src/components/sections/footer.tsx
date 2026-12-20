'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {FaGithub} from 'react-icons/fa';
import {ArrowUpRight, Globe, Mail, MessageCircle, Send} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {WorldClock} from '@/components/world-clock';
import {trackEvent} from '@/lib/analytics';
import {useMotion} from '@/hooks/use-motion';

const linkClass =
  'group inline-flex items-center gap-2.5 font-mono text-[11px] tracking-[0.02em] text-ink-2 transition-colors hover:text-signal';

export function Footer() {
  const t = useTranslations('footer');
  const {durationScale} = useMotion();
  const host = new URL(siteConfig.url).host;
  const commit = process.env.NEXT_PUBLIC_COMMIT_SHA;
  const hasCommit = !!commit && /^[0-9a-f]{7,40}$/i.test(commit);
  // Never read the clock during render: the export is prerendered at build
  // time, so a render-time year can mismatch at hydration after New Year.
  // The placeholder is replaced in an effect once mounted.
  const [year, setYear] = useState<string | null>(null);

  useEffect(() => {
    setYear(String(new Date().getFullYear()));
  }, []);

  const headingWords = t('cta').split(' ');
  const headingLead = headingWords.slice(0, -1).join(' ');
  const headingAccent = headingWords[headingWords.length - 1];

  return (
    <footer id="contact" className="relative overflow-hidden border-t border-hairline pt-20 md:pt-28">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_80%_at_20%_0%,var(--signal-glow),transparent_70%)] opacity-70"
      />

      <div className="shell relative">
        <motion.div
          initial={{opacity: 0}}
          whileInView={{opacity: 1}}
          viewport={{once: true, margin: '0px 0px 80px 0px'}}
          transition={{duration: 0.3 * durationScale}}
        >
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h2 className="display text-[clamp(2rem,4.6vw,3.4rem)]">
                {headingLead}{' '}
                <span className="text-brand-400">{headingAccent}</span>
              </h2>
            </div>
            <div className="lg:col-span-5 lg:justify-self-end lg:pb-2">
              <a
                href={siteConfig.social.telegram}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('cta_click', {location: 'footer', type: 'telegram'})}
                className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-signal px-6 font-mono text-[11px] uppercase tracking-[0.14em] text-black transition-[box-shadow,background-color] duration-300 hover:signal-glow"
              >
                {t('ctaButton')}
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-2">{t('ctaDescription')}</p>
            </div>
          </div>

          <div className="mt-16 grid gap-x-8 gap-y-10 border-t border-hairline pt-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-lg font-semibold tracking-[-0.01em] text-ink-1">{siteConfig.alias}</p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">{t('role')}</p>
              <p className="mt-1.5 font-mono text-[11px] text-ink-2">{host}</p>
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
                  <Send size={12} className="text-ink-3 transition-colors group-hover:text-signal" />
                  Telegram
                </a>
                <a
                  href={siteConfig.social.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                  onClick={() => trackEvent('social_click', {platform: 'telegram'})}
                >
                  <MessageCircle size={12} className="text-ink-3 transition-colors group-hover:text-signal" />
                  {t('dmLabel')}
                </a>
                <a
                  href={`mailto:${siteConfig.email}`}
                  className={linkClass}
                  onClick={() => trackEvent('cta_click', {location: 'footer', type: 'email'})}
                >
                  <Mail size={12} className="text-ink-3 transition-colors group-hover:text-signal" />
                  {siteConfig.email}
                </a>
                <a
                  href={siteConfig.social.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                  onClick={() => trackEvent('social_click', {platform: 'github'})}
                >
                  <FaGithub size={12} className="text-ink-3 transition-colors group-hover:text-signal" />
                  GitHub
                </a>
                <a href={siteConfig.url} className={linkClass}>
                  <Globe size={12} className="text-ink-3 transition-colors group-hover:text-signal" />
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
                className="group inline-flex items-center gap-1.5 font-mono text-sm text-ink-1 transition-colors hover:text-signal"
              >
                @xyecoderaexe
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <p className="mt-2 text-xs leading-relaxed text-ink-2">{t('channelDescription')}</p>
              <a
                href={siteConfig.social.telegramChannel}
                target="_blank"
                rel="noopener noreferrer"
                className="link-underline mt-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-brand-400"
              >
                {t('channelCta')}
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>

            <div>
              <p className="label mb-4">{t('time')}</p>
              <div className="panel-quiet px-3.5 py-3 [&>div]:gap-5">
                <WorldClock />
              </div>
            </div>
          </div>

          <div className="mt-14 flex flex-col gap-3 border-t border-hairline py-6 font-mono text-[10px] tracking-[0.04em] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{t('copyright', {year: year ?? '—'})}</p>
            <p className="max-w-md normal-case tracking-normal text-ink-3 sm:text-right">{t('builtWith')}</p>
          </div>

          <div className="flex flex-col gap-2 border-t border-hairline py-4 font-mono text-[10px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="cursor-default select-all">{hasCommit ? `build ${commit}` : ''}</p>
            <p className="hidden select-none [@media(hover:hover)_and_(pointer:fine)]:block">
              {t.rich('shortcutHint', {
                kbd: (chunks) => (
                  <kbd className="mx-0.5 rounded-full border border-hairline bg-surface-1 px-2 py-0.5 text-ink-2">{chunks}</kbd>
                ),
              })}
            </p>
          </div>
        </motion.div>
      </div>
    </footer>
  );
}
