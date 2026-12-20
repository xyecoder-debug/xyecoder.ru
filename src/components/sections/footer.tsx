'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {FaGithub} from 'react-icons/fa';
import {Mail, MessageCircle, Send} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {trackEvent} from '@/lib/analytics';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

const linkClass =
  'group inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.02em] text-ink-2 transition-colors hover:text-signal';

const iconClass =
  'shrink-0 text-ink-3 transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:text-signal';

export function Footer() {
  const t = useTranslations('footer');
  const commit = process.env.NEXT_PUBLIC_COMMIT_SHA;
  const hasCommit = !!commit && /^[0-9a-f]{7,40}$/i.test(commit);
  // Never read the clock during render: the export is prerendered at build
  // time, so a render-time year can mismatch at hydration after New Year.
  const [year, setYear] = useState<string | null>(null);

  useEffect(() => {
    setYear(String(new Date().getFullYear()));
  }, []);

  return (
    <footer id="contact" className="border-t border-hairline">
      <div className="shell py-5">
        <AnimatedReveal
          variant="fade"
          margin="0px 0px 80px 0px"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href={siteConfig.social.telegramChannel}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
              onClick={() => trackEvent('social_click', {platform: 'telegram_channel'})}
            >
              <Send size={12} className={iconClass} aria-hidden />
              xyecoder
            </a>
            <a
              href={siteConfig.social.github}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
              onClick={() => trackEvent('social_click', {platform: 'github'})}
            >
              <FaGithub size={12} className={iconClass} aria-hidden />
              GitHub
            </a>
            <a
              href={`mailto:${siteConfig.email}`}
              className={linkClass}
              onClick={() => trackEvent('cta_click', {location: 'footer', type: 'email'})}
            >
              <Mail size={12} className={iconClass} aria-hidden />
              {siteConfig.email}
            </a>
            <a
              href={siteConfig.social.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
              onClick={() => trackEvent('social_click', {platform: 'telegram'})}
            >
              <MessageCircle size={12} className={iconClass} aria-hidden />
              {t('dmLabel')}
            </a>
          </div>

          <p className="font-mono text-[11px] leading-relaxed tracking-[0.02em] text-ink-2 sm:text-right">
            {t('copyright', {year: year ?? '—'})}
            {' · '}
            {t('builtWith')}
            {hasCommit ? ` · build ${commit}` : ''}
          </p>
        </AnimatedReveal>
      </div>
    </footer>
  );
}
