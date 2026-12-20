'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowUpRight, Check, Link2} from 'lucide-react';
import {
  formatTime,
  hostnameOf,
  postAnchorId,
  prepareTextHtml,
  type FeedPost,
} from '@/lib/feed';
import {PostMedia} from './post-media';

type Props = {
  post: FeedPost;
  fresh: boolean;
  edited: boolean;
  onOpenMedia: (postId: number, photoIndex: number) => void;
};

export function PostCard({post, fresh, edited, onOpenMedia}: Props) {
  const t = useTranslations('feed');
  const [copied, setCopied] = useState(false);
  const anchor = postAnchorId(post.id);
  const time = formatTime(post.date);
  const showEdited = edited || post.edited;
  const previewHost = post.linkPreview ? hostnameOf(post.linkPreview.url) : '';

  async function copyLink() {
    const url = `${window.location.origin}${window.location.pathname}#${anchor}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be blocked: falling back to the anchor still shares the post.
      window.location.hash = anchor;
    }
  }

  function toggleSpoiler(event: React.SyntheticEvent, key?: string) {
    if (key && key !== 'Enter' && key !== ' ') return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest('a')) return;
    const spoiler = target.closest<HTMLElement>('.tg-spoiler');
    if (!spoiler) return;
    if (key) event.preventDefault();
    const revealed = spoiler.classList.toggle('is-revealed');
    spoiler.setAttribute('aria-pressed', String(revealed));
  }

  return (
    <article
      id={anchor}
      tabIndex={-1}
      data-feed-post
      data-fresh={fresh ? 'true' : undefined}
      className="feed-post group relative scroll-mt-28 border-t border-hairline py-6 first:border-t-0 focus:outline-none sm:py-7"
    >
      <header className="mb-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
        <span aria-hidden className="h-1 w-1 rounded-full bg-signal/70" />
        {time ? (
          <time dateTime={post.date ?? undefined} className="tabular-nums">
            {time}
          </time>
        ) : (
          <span>{t('undated')}</span>
        )}
        <span aria-hidden className="h-2.5 w-px bg-hairline" />
        <a
          href={`#${anchor}`}
          aria-label={t('permalink')}
          className="tabular-nums transition-colors hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
        >
          #{post.id}
        </a>
        {showEdited && (
          <span
            title={t('editedTitle')}
            className="rounded-full border border-signal/30 bg-signal-soft px-1.5 py-px text-[9px] normal-case tracking-[0.08em] text-signal"
          >
            {t('edited')}
          </span>
        )}
        <span className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={copyLink}
            aria-label={copied ? t('linkCopied') : t('copyLink')}
            title={copied ? t('linkCopied') : t('copyLink')}
            className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-surface-2 hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-signal" aria-hidden />
            ) : (
              <Link2 className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
          {post.url && (
            <a
              href={post.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('openPost')}
              title={t('openPost')}
              className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-surface-2 hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
        </span>
      </header>

      {post.textHtml && (
        <div
          dir="auto"
          className="feed-prose"
          onClick={(event) => toggleSpoiler(event)}
          onKeyDown={(event) => toggleSpoiler(event, event.key)}
          dangerouslySetInnerHTML={{__html: prepareTextHtml(post.textHtml, t('spoiler'))}}
        />
      )}

      <PostMedia post={post} onOpenMedia={(photoIndex) => onOpenMedia(post.id, photoIndex)} />

      {post.linkPreview && (
        <a
          href={post.linkPreview.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group/preview mt-3 block overflow-hidden rounded-xl border border-hairline bg-surface-1 transition-colors hover:border-hairline-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
        >
          {post.linkPreview.image && (
            <span className="block aspect-[1.91/1] w-full overflow-hidden border-b border-hairline bg-surface-2">
              <img
                src={post.linkPreview.image}
                alt=""
                width={1200}
                height={630}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 group-hover/preview:scale-[1.02]"
              />
            </span>
          )}
          <span className="block p-3.5 sm:p-4">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              {post.linkPreview.siteName || previewHost || 'link'}
              <ArrowUpRight
                className="h-3 w-3 transition-transform duration-300 group-hover/preview:-translate-y-0.5 group-hover/preview:translate-x-0.5"
                aria-hidden
              />
            </span>
            {post.linkPreview.title && (
              <span className="mt-1.5 block text-sm font-medium leading-snug text-ink-1">
                {post.linkPreview.title}
              </span>
            )}
            {post.linkPreview.description && (
              <span className="feed-readable mt-1 line-clamp-3 block text-xs leading-relaxed text-ink-2">
                {post.linkPreview.description}
              </span>
            )}
          </span>
        </a>
      )}
    </article>
  );
}
