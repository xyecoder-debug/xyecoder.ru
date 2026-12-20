'use client';

import {useState, useEffect, useCallback} from 'react';
import {useTranslations} from 'next-intl';
import {Link2, Check, ArrowLeft} from 'lucide-react';
import {FaXTwitter, FaLinkedinIn, FaRedditAlien, FaHackerNews} from 'react-icons/fa6';
import {FaRegCopy} from 'react-icons/fa';
import type {TocEntry} from '@/lib/thoughts';
import {motionScrollBehavior} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

type Props = {
  entries: TocEntry[];
  title: string;
  backHref: string;
  backLabel: string;
  desktop?: boolean;
};

const shareButtonClass =
  'inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface-1 px-2.5 py-1.5 text-xs text-ink-3 transition-colors hover:border-hairline-strong hover:bg-surface-2 hover:text-ink-1';

export function ThoughtToc({entries, title, backHref, backLabel, desktop}: Props) {
  const t = useTranslations('thoughts');
  const {level} = useMotion();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareTitle, setShareTitle] = useState('');

  useEffect(() => {
    setShareUrl(encodeURIComponent(window.location.href));
    setShareTitle(encodeURIComponent(title));
  }, [title]);

  useEffect(() => {
    const headings = entries.map((e) => document.getElementById(e.id)).filter(Boolean) as HTMLElement[];
    if (headings.length === 0) return;

    const update = () => {
      let current: string | null = null;
      for (const el of headings) {
        if (el.getBoundingClientRect().top <= 120) {
          current = el.id;
        }
      }
      setActiveId(current);
    };

    window.addEventListener('scroll', update, {passive: true});
    update();
    return () => window.removeEventListener('scroll', update);
  }, [entries]);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({top, behavior: motionScrollBehavior(level)});
    }
  }, [level]);

  const copyAnchor = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }, []);

  if (entries.length === 0) return null;

  if (desktop) {
    return (
      <aside className="hidden xl:block sticky top-28 self-start">
        <a
          href={backHref}
          className="mb-5 inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface-1 px-2.5 py-1.5 text-xs text-ink-3 transition-colors hover:border-hairline-strong hover:text-ink-1"
        >
          <ArrowLeft className="w-3 h-3" aria-hidden="true" />
          {backLabel}
        </a>

        <nav aria-label={t('toc')}>
          <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">
            {t('toc')}
          </p>
          <ul className="space-y-1 border-l border-hairline">
            {entries.map((entry) => (
              <li key={entry.id} className="relative group">
                <span
                  className={`absolute left-0 top-0 bottom-0 w-0.5 rounded-full transition-colors duration-200 ${
                    activeId === entry.id ? 'bg-signal' : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
                <div className="flex items-center">
                  <button
                    onClick={() => scrollTo(entry.id)}
                    className={`block py-1 text-xs leading-snug transition-colors text-left flex-1 ${
                      entry.level === 3 ? 'pl-5' : 'pl-3'
                    } ${activeId === entry.id ? 'text-signal' : 'text-ink-3 hover:text-ink-1'}`}
                  >
                    {entry.text}
                  </button>
                  <button
                    onClick={(e) => copyAnchor(e, entry.id)}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-ink-3 hover:text-ink-1 transition-all shrink-0"
                    title={t('copySectionLink')}
                    aria-label={t('copySectionLink')}
                  >
                    {copiedId === entry.id ? (
                      <Check className="w-3 h-3 text-signal" />
                    ) : (
                      <Link2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </nav>

        <ShareButtons shareUrl={shareUrl} shareTitle={shareTitle} onCopyLink={copyLink} copiedLink={copiedLink} />
      </aside>
    );
  }

  return (
    <nav aria-label={t('toc')} className="xl:hidden mb-10 rounded-xl border border-hairline bg-surface-1 p-4 sm:p-5">
      <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">
        {t('toc')}
      </p>
      <ul className="space-y-1.5">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              onClick={() => scrollTo(entry.id)}
              className={`block text-sm text-left transition-colors ${
                entry.level === 3 ? 'pl-4' : ''
              } ${activeId === entry.id ? 'text-signal' : 'text-ink-2 hover:text-ink-1'}`}
            >
              {entry.text}
            </button>
          </li>
        ))}
      </ul>
      <ShareButtons shareUrl={shareUrl} shareTitle={shareTitle} onCopyLink={copyLink} copiedLink={copiedLink} />
    </nav>
  );
}

function ShareButtons({
  shareUrl,
  shareTitle,
  onCopyLink,
  copiedLink,
}: {
  shareUrl: string;
  shareTitle: string;
  onCopyLink: () => void;
  copiedLink: boolean;
}) {
  const t = useTranslations('thoughts');
  return (
    <div className="mt-6 border-t border-hairline pt-5">
      <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">
        {t('share')}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <a
          href={`https://x.com/intent/tweet?url=${shareUrl}&text=${shareTitle}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareButtonClass}
          aria-label={t('shareOnX')}
        >
          <FaXTwitter size={12} aria-hidden="true" />
          <span>{t('sharePost')}</span>
        </a>
        <a
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareButtonClass}
          aria-label={t('shareOnLinkedIn')}
        >
          <FaLinkedinIn size={12} aria-hidden="true" />
          <span>{t('shareAction')}</span>
        </a>
        <a
          href={`https://reddit.com/submit?url=${shareUrl}&title=${shareTitle}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareButtonClass}
          aria-label={t('shareOnReddit')}
        >
          <FaRedditAlien size={12} aria-hidden="true" />
          <span>{t('shareReddit')}</span>
        </a>
        <a
          href={`https://news.ycombinator.com/submitlink?u=${shareUrl}&t=${shareTitle}`}
          target="_blank"
          rel="noopener noreferrer"
          className={shareButtonClass}
          aria-label={t('shareOnHackerNews')}
        >
          <FaHackerNews size={12} aria-hidden="true" />
          <span>{t('shareHackerNews')}</span>
        </a>
        <button
          type="button"
          onClick={onCopyLink}
          className={shareButtonClass}
          aria-label={copiedLink ? t('linkCopied') : t('copyLink')}
        >
          {copiedLink ? (
            <>
              <Check className="w-3 h-3 text-signal" aria-hidden="true" />
              <span className="text-signal">{t('linkCopied')}</span>
            </>
          ) : (
            <>
              <FaRegCopy size={11} aria-hidden="true" />
              <span>{t('copyLink')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
