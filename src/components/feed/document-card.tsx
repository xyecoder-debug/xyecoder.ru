'use client';

import {useTranslations} from 'next-intl';
import {ArrowUpRight, Download, FileText} from 'lucide-react';
import type {FeedMedia} from '@/lib/feed';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

function extensionOf(media: FeedMedia): string {
  if (media.ext) return media.ext;
  const fromTitle = /\.([a-z0-9]{1,5})$/i.exec(media.title ?? '')?.[1];
  return (fromTitle ?? '').toLowerCase();
}

type Props = {
  media: FeedMedia;
  postUrl: string;
};

/** File card: the public preview never exposes document bytes, only a link. */
export function DocumentCard({media, postUrl}: Props) {
  const t = useTranslations('feed');
  const ext = extensionOf(media);
  const size = formatBytes(media.fileSize ?? 0);
  const direct = media.href && !/^https?:\/\/(?:www\.)?t\.me\//i.test(media.href) ? media.href : null;

  return (
    <div className="mt-3 flex items-stretch overflow-hidden rounded-xl border border-hairline bg-surface-1">
      <span
        aria-hidden
        className="flex w-12 shrink-0 items-center justify-center border-r border-hairline bg-surface-2 font-mono text-[10px] uppercase tracking-[0.08em] text-signal"
      >
        {ext || <FileText className="h-4 w-4" />}
      </span>
      <span className="min-w-0 flex-1 px-3 py-2.5">
        <span className="block truncate text-sm leading-snug text-ink-1" title={media.title}>
          {media.title || t('document')}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
          {t('document')}
          {size && (
            <>
              <span aria-hidden>·</span>
              <span className="tabular-nums normal-case tracking-[0.04em]">{size}</span>
            </>
          )}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 border-l border-hairline px-1.5">
        {direct && (
          <a
            href={direct}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('download')}
            title={t('download')}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface-2 hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        <a
          href={postUrl || direct || undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('openPost')}
          title={t('openPost')}
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface-2 hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
        >
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      </span>
    </div>
  );
}
