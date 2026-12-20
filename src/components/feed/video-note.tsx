'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowUpRight, Play, Video} from 'lucide-react';
import type {FeedMedia} from '@/lib/feed';

type Props = {
  media: FeedMedia;
  postUrl: string;
};

/** Round video message: a circular poster with an explicit play button. */
export function VideoNote({media, postUrl}: Props) {
  const t = useTranslations('feed');
  const [playing, setPlaying] = useState(false);
  const label = t('videoNote');

  if (!media.src) {
    return (
      <a
        href={postUrl || undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 flex w-fit items-center gap-3 rounded-full border border-hairline bg-surface-1 py-1.5 pl-1.5 pr-4 transition-colors hover:border-hairline-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
      >
        <span className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-hairline bg-surface-2">
          {media.poster ? (
            <img src={media.poster} alt="" width={56} height={56} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Video className="h-5 w-5 text-ink-3" aria-hidden />
          )}
          <span aria-hidden className="feed-media-overlay absolute inset-0 flex items-center justify-center">
            <Play className="h-4 w-4 fill-current" />
          </span>
        </span>
        <span className="min-w-0">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">{label}</span>
          <span className="mt-0.5 block text-xs text-ink-2">{t('mediaUnavailable')}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden />
      </a>
    );
  }

  return (
    <figure className="mt-3 w-fit">
      <div className="relative h-40 w-40 overflow-hidden rounded-full border border-hairline bg-black/40 sm:h-48 sm:w-48">
        {playing ? (
          <video
            controls
            autoPlay
            playsInline
            preload="none"
            poster={media.poster}
            width={192}
            height={192}
            aria-label={label}
            className="h-full w-full object-cover"
          >
            <source src={media.src} type="video/mp4" />
          </video>
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`${t('play')} ${label}`}
            className="group/note relative block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
          >
            {media.poster ? (
              <img src={media.poster} alt="" width={192} height={192} loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-surface-2 text-ink-3">
                <Video className="h-6 w-6" aria-hidden />
              </span>
            )}
            <span aria-hidden className="feed-media-overlay absolute inset-0 flex items-center justify-center transition-transform duration-300 group-hover/note:scale-110">
              <Play className="h-6 w-6 fill-current" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-1.5 flex items-center gap-2 pl-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-3">
        <span aria-hidden className="h-1 w-1 rounded-full bg-signal/60" />
        {label}
        {media.duration ? <span className="tabular-nums">· {media.duration}s</span> : null}
      </figcaption>
    </figure>
  );
}
