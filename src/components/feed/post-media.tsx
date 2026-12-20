'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {ImageOff, Maximize2, Play} from 'lucide-react';
import {cn} from '@/lib/utils';
import {useMotion} from '@/hooks/use-motion';
import {
  albumLayout,
  mediaAspectRatio,
  mediaDimensions,
  photoIndexOf,
  photoMedia,
  type FeedMedia,
  type FeedPost,
} from '@/lib/feed';

type PostMediaProps = {
  post: FeedPost;
  onOpenMedia: (photoIndex: number) => void;
};

export function PostMedia({post, onOpenMedia}: PostMediaProps) {
  if (post.media.length === 0) return null;

  if (post.media.length === 1) {
    const media = post.media[0];
    return (
      <div className="mt-3">
        {media.type === 'photo' ? (
          <PhotoButton media={media} onOpen={() => onOpenMedia(0)} total={1} index={0} single />
        ) : (
          <VideoBlock media={media} autoplay={media.type === 'gif'} postUrl={post.url} />
        )}
      </div>
    );
  }

  return <Album post={post} onOpenMedia={onOpenMedia} />;
}

// ---- Photos ------------------------------------------------------------

type PhotoButtonProps = {
  media: FeedMedia;
  onOpen: () => void;
  index: number;
  total: number;
  single?: boolean;
  overlay?: React.ReactNode;
  className?: string;
};

function PhotoButton({media, onOpen, index, total, single, overlay, className}: PhotoButtonProps) {
  const t = useTranslations('feed');
  const dims = mediaDimensions(media);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('openPhoto', {index: index + 1, total})}
      className={cn(
        'group/photo relative block w-full overflow-hidden bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60',
        single && 'rounded-xl border border-hairline',
        className,
      )}
    >
      <img
        src={media.src}
        alt=""
        width={dims.width}
        height={dims.height}
        loading="lazy"
        decoding="async"
        className={cn(
          'block w-full transition-transform duration-500',
          single ? 'h-auto max-h-[78vh] object-contain' : 'h-full object-cover group-hover/photo:scale-[1.03]',
        )}
      />
      {overlay}
      {single && (
        <span
          aria-hidden
          className="feed-media-overlay pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full opacity-0 transition-opacity duration-300 group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  );
}

// ---- Album -------------------------------------------------------------

function Album({post, onOpenMedia}: {post: FeedPost; onOpenMedia: (photoIndex: number) => void}) {
  const t = useTranslations('feed');
  const {tiles, overflow} = albumLayout(post.media.length);
  const shown = post.media.slice(0, tiles);
  const photos = photoMedia(post.media);

  return (
    <div
      role="group"
      aria-label={t('album', {count: post.media.length})}
      className="mt-3 grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl border border-hairline bg-surface-1 p-1.5"
    >
      {shown.map((media, i) => {
        const isLast = i === shown.length - 1;
        const span = shown.length === 3 && isLast ? 'col-span-2 aspect-[2/1]' : 'aspect-square';

        if (media.type === 'photo') {
          const photoIndex = photoIndexOf(post.media, media);
          return (
            <PhotoButton
              key={`${media.src}-${i}`}
              media={media}
              index={photoIndex}
              total={photos.length}
              onOpen={() => onOpenMedia(photoIndex)}
              className={span}
              overlay={
                isLast && overflow > 0 ? (
                  <span
                    aria-hidden
                    className="feed-media-overlay absolute inset-0 flex items-center justify-center font-mono text-sm tracking-[0.04em]"
                  >
                    +{overflow}
                  </span>
                ) : (
                  <span
                    aria-hidden
                    className="feed-media-overlay pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                )
              }
            />
          );
        }

        return (
          <div key={`${media.src}-${i}`} className={`relative ${span}`}>
            <AlbumVideo media={media} postUrl={post.url} />
            {isLast && overflow > 0 && (
              <span
                aria-hidden
                className="feed-media-overlay pointer-events-none absolute inset-0 z-10 flex items-center justify-center font-mono text-sm tracking-[0.04em]"
              >
                +{overflow}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---- Video / GIF -------------------------------------------------------

function VideoBlock({
  media,
  autoplay,
  postUrl,
}: {
  media: FeedMedia;
  autoplay: boolean;
  postUrl: string;
}) {
  const t = useTranslations('feed');
  const {reduced} = useMotion();
  const dims = mediaDimensions(media);
  const aspect = mediaAspectRatio(media);
  const label = media.type === 'gif' ? t('gif') : t('video');
  const canAutoplay = autoplay && !reduced;

  if (!media.src) {
    return (
      <a
        href={postUrl || undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label}: ${t('mediaUnavailable')}`}
        className="relative block overflow-hidden rounded-xl border border-hairline bg-surface-2 transition-colors hover:border-hairline-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
      >
        {media.poster ? (
          <img
            src={media.poster}
            alt=""
            width={dims.width}
            height={dims.height}
            loading="lazy"
            decoding="async"
            className="h-auto w-full object-cover"
          />
        ) : (
          <span className="flex aspect-video items-center justify-center text-ink-3">
            <ImageOff className="h-5 w-5" aria-hidden />
          </span>
        )}
        <span
          aria-hidden
          className="feed-media-overlay absolute inset-0 flex items-center justify-center"
        >
          <Play className="h-6 w-6 fill-current" />
        </span>
      </a>
    );
  }

  return (
    <figure className="relative overflow-hidden rounded-xl border border-hairline bg-black/30">
      <video
        controls={!canAutoplay}
        autoPlay={canAutoplay}
        muted={autoplay}
        loop={autoplay}
        playsInline
        preload="metadata"
        poster={media.poster}
        width={dims.width}
        height={dims.height}
        aria-label={label}
        className="h-auto max-h-[78vh] w-full"
        style={aspect ? {aspectRatio: aspect} : undefined}
      >
        <source src={media.src} type="video/mp4" />
      </video>
      <span
        aria-hidden
        className="feed-media-overlay pointer-events-none absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em]"
      >
        {label}
      </span>
    </figure>
  );
}

function AlbumVideo({media, postUrl}: {media: FeedMedia; postUrl: string}) {
  const t = useTranslations('feed');
  const [playing, setPlaying] = useState(false);
  const dims = mediaDimensions(media);
  const label = media.type === 'gif' ? t('gif') : t('video');

  if (playing && media.src) {
    return (
      <video
        controls
        autoPlay
        playsInline
        muted={media.type === 'gif'}
        loop={media.type === 'gif'}
        poster={media.poster}
        width={dims.width}
        height={dims.height}
        aria-label={label}
        className="h-full w-full bg-[#070908] object-contain"
      >
        <source src={media.src} type="video/mp4" />
      </video>
    );
  }

  const face = (
    <>
      {media.poster ? (
        <img
          src={media.poster}
          alt=""
          width={dims.width}
          height={dims.height}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-surface-2 text-ink-3">
          <ImageOff className="h-4 w-4" aria-hidden />
        </span>
      )}
      <span
        aria-hidden
        className="feed-media-overlay absolute inset-0 flex items-center justify-center"
      >
        <Play className="h-4 w-4 fill-current" />
      </span>
      <span
        aria-hidden
        className="feed-media-overlay absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em]"
      >
        {label}
      </span>
    </>
  );

  if (!media.src) {
    return (
      <a
        href={postUrl || undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label}: ${t('mediaUnavailable')}`}
        className="relative block h-full w-full overflow-hidden bg-surface-2"
      >
        {face}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`${t('play')} ${label}`}
      className="relative block h-full w-full overflow-hidden bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
    >
      {face}
    </button>
  );
}
