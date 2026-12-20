'use client';

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {ArrowUp, ArrowUpRight, ChevronDown} from 'lucide-react';
import {useMotion} from '@/hooks/use-motion';
import {motionScrollBehavior} from '@/lib/motion';
import {
  FEED_DATA_URL,
  FEED_INITIAL_BATCH,
  FEED_MANIFEST_URL,
  FEED_POLL_INTERVAL,
  expandVisibleCount,
  formatDateLabel,
  formatTime,
  groupPostsByDate,
  isNearTop,
  mergeFeedPosts,
  normalizeFeedData,
  parseTelegramManifest,
  photoMedia,
  postAnchorId,
  visibleCountForIndex,
  type FeedChannel,
  type FeedPost,
} from '@/lib/feed';
import {ChannelHeader, type FeedSyncState} from './channel-header';
import {PostCard} from './post-card';
import {Lightbox} from './lightbox';

type Props = {
  channel: FeedChannel;
};

function DateSeparator({label, weekday, count}: {label: string; weekday: string; count: number}) {
  return (
    <div className="feed-date-separator sticky top-[4.5rem] z-10 -mx-5 flex items-center gap-3 px-5 py-2 sm:-mx-6 sm:px-6">
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 bg-signal" />
      <h2 className="truncate font-mono text-[10px] uppercase tracking-[0.16em] text-ink-2">
        {label}
        {weekday && <span className="text-ink-3"> · {weekday}</span>}
      </h2>
      <span aria-hidden className="h-px flex-1 bg-hairline" />
      <span className="font-mono text-[10px] tabular-nums text-ink-3">
        {String(count).padStart(2, '0')}
      </span>
    </div>
  );
}

export function FeedClient({channel}: Props) {
  const t = useTranslations('feed');
  const locale = useLocale();
  const {level} = useMotion();

  const [posts, setPosts] = useState<FeedPost[]>(channel.posts);
  const [updatedAt, setUpdatedAt] = useState(channel.fetchedAt);
  const [visible, setVisible] = useState(FEED_INITIAL_BATCH);
  const [freshIds, setFreshIds] = useState<ReadonlySet<number>>(() => new Set<number>());
  const [editedIds, setEditedIds] = useState<ReadonlySet<number>>(() => new Set<number>());
  const [queued, setQueued] = useState<FeedPost[]>([]);
  const [syncState, setSyncState] = useState<FeedSyncState>('idle');
  const [lightbox, setLightbox] = useState<{postId: number; index: number} | null>(null);
  const [hashTarget, setHashTarget] = useState<number | null>(null);
  const [focusPostId, setFocusPostId] = useState<number | null>(null);

  const postsRef = useRef(posts);
  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  const hashTargetRef = useRef<number | null>(null);
  useEffect(() => {
    hashTargetRef.current = hashTarget;
  }, [hashTarget]);

  // ---- Hot updates: poll the manifest, swap feed.json only on a new version.
  const applyIncoming = useCallback((incoming: FeedPost[], windowMinId?: number | null) => {
    if (incoming.length === 0) return;
    const current = postsRef.current;
    const result = mergeFeedPosts(current, incoming, {windowMinId});
    const added = new Set(result.addedIds);
    const removed = new Set(result.removedIds);

    // Edits and deletions apply immediately, even when nothing was added.
    if (result.editedIds.length > 0 || removed.size > 0) {
      setPosts(result.posts.filter((post) => !added.has(post.id)));
      if (result.editedIds.length > 0) {
        setEditedIds((previous) => {
          const next = new Set(previous);
          for (const id of result.editedIds) next.add(id);
          return next;
        });
      }
      if (removed.size > 0) {
        setFreshIds((previous) => {
          const next = new Set(previous);
          for (const id of removed) next.delete(id);
          return next;
        });
        setEditedIds((previous) => {
          const next = new Set(previous);
          for (const id of removed) next.delete(id);
          return next;
        });
        setQueued((previous) => previous.filter((post) => !removed.has(post.id)));
        setLightbox((previous) =>
          previous && removed.has(previous.postId) ? null : previous,
        );
      }
    }

    if (added.size === 0) return;

    // A deep link to a post that only exists in the runtime feed must win
    // over the "new posts" pill, otherwise it could never be scrolled to.
    const targeted =
      hashTargetRef.current !== null &&
      result.posts.some((post) => added.has(post.id) && post.id === hashTargetRef.current);

    if (isNearTop(window.scrollY) || targeted) {
      setPosts(result.posts);
      setFreshIds((previous) => {
        const next = new Set(previous);
        for (const id of added) next.add(id);
        return next;
      });
    } else {
      const additions = result.posts.filter((post) => added.has(post.id));
      setQueued((previous) => mergeFeedPosts(previous, additions).posts);
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    let busy = false;
    let version: string | null = null;
    let syncedOnce = false;

    const check = async () => {
      if (disposed || busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const manifestResponse = await fetch(`${FEED_MANIFEST_URL}?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!manifestResponse.ok) throw new Error(`manifest ${manifestResponse.status}`);
        const manifest = parseTelegramManifest(await manifestResponse.json());
        if (!manifest) throw new Error('manifest shape');

        if (version === manifest.version) {
          setSyncState('ok');
          return;
        }

        // The first poll always pulls the feed: edits and deletions do not
        // change latestId or count, only the manifest version.
        const feedResponse = await fetch(
          `${FEED_DATA_URL}?v=${encodeURIComponent(manifest.version)}`,
          {cache: 'no-store'},
        );
        if (!feedResponse.ok) throw new Error(`feed ${feedResponse.status}`);
        const feed = normalizeFeedData(await feedResponse.json());
        if (disposed) return;
        version = manifest.version;
        syncedOnce = true;
        applyIncoming(feed.posts, feed.windowMinId);
        if (feed.fetchedAt) setUpdatedAt(feed.fetchedAt);
        setSyncState('ok');
      } catch {
        // Keep the data already on screen; retry on the next tick.
        version = null;
        if (
          !disposed &&
          (syncedOnce || (typeof navigator !== 'undefined' && navigator.onLine === false))
        ) {
          setSyncState('error');
        }
      } finally {
        busy = false;
      }
    };

    void check();
    const timer = window.setInterval(() => void check(), FEED_POLL_INTERVAL);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [applyIncoming]);

  // ---- Deep links: #post-<id> must render its batch before scrolling.
  useEffect(() => {
    const parseHash = () => {
      const match = /^#post-(\d+)$/.exec(window.location.hash);
      setHashTarget(match ? Number(match[1]) : null);
    };
    parseHash();
    window.addEventListener('hashchange', parseHash);
    return () => window.removeEventListener('hashchange', parseHash);
  }, []);

  useEffect(() => {
    if (hashTarget === null) return;
    const index = posts.findIndex((post) => post.id === hashTarget);
    if (index < 0) return;
    const needed = visibleCountForIndex(index, posts.length);
    if (needed > visible) {
      setVisible(needed);
      return;
    }
    const element = document.getElementById(postAnchorId(hashTarget));
    if (!element) return;
    window.requestAnimationFrame(() => {
      element.scrollIntoView({block: 'start', behavior: 'auto'});
    });
    setHashTarget(null);
  }, [hashTarget, posts, visible]);

  // Focus lands on the newest post after revealing a queued batch.
  useEffect(() => {
    if (focusPostId === null) return;
    document.getElementById(postAnchorId(focusPostId))?.focus({preventScroll: true});
    setFocusPostId(null);
  }, [focusPostId, posts]);

  // ---- Progressive loading.
  const loadMore = () => {
    const next = posts.slice(visible, expandVisibleCount(visible, posts.length));
    setFreshIds((previous) => {
      const updated = new Set(previous);
      for (const post of next) updated.add(post.id);
      return updated;
    });
    setVisible((current) => expandVisibleCount(current, posts.length));
  };

  const revealQueued = () => {
    if (queued.length === 0) return;
    const merged = mergeFeedPosts(posts, queued);
    setPosts(merged.posts);
    setFreshIds((previous) => {
      const updated = new Set(previous);
      for (const post of queued) updated.add(post.id);
      return updated;
    });
    setQueued([]);
    window.scrollTo({top: 0, behavior: motionScrollBehavior(level)});
    const newest = merged.posts[0];
    if (newest) setFocusPostId(newest.id);
  };

  // ---- Lightbox.
  const openMedia = useCallback((postId: number, photoIndex: number) => {
    setLightbox({postId, index: Math.max(0, photoIndex)});
  }, []);

  const closeLightbox = useCallback(() => setLightbox(null), []);

  const navigateLightbox = useCallback((direction: number) => {
    setLightbox((previous) => {
      if (!previous) return previous;
      const post = postsRef.current.find((item) => item.id === previous.postId);
      const total = post ? photoMedia(post.media).length : 0;
      if (total <= 1) return previous;
      return {...previous, index: (previous.index + direction + total) % total};
    });
  }, []);

  const groups = useMemo(
    () => groupPostsByDate(posts.slice(0, visible), locale),
    [posts, visible, locale],
  );

  const lightboxPost = lightbox
    ? posts.find((post) => post.id === lightbox.postId) ?? null
    : null;
  const lightboxItems = lightboxPost ? photoMedia(lightboxPost.media) : [];
  const lightboxIndex =
    lightbox && lightboxItems.length > 0
      ? Math.min(lightbox.index, lightboxItems.length - 1)
      : 0;
  const lightboxMeta = lightboxPost
    ? [
        formatDateLabel(lightboxPost.date, locale),
        formatTime(lightboxPost.date),
        `#${lightboxPost.id}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <div>
      <ChannelHeader
        channel={channel}
        postCount={posts.length}
        updatedAt={updatedAt}
        syncState={syncState}
      />

      <p className="sr-only" aria-live="polite">
        {t('shownCount', {shown: Math.min(visible, posts.length), total: posts.length})}
      </p>
      <p className="sr-only" aria-live="polite">
        {queued.length > 0 ? t('newPosts', {count: queued.length}) : ''}
      </p>

      {posts.length === 0 ? (
        <div className="panel-quiet corner-ticks flex flex-col items-start gap-3 px-5 py-8 sm:px-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-3">
            <span className="text-signal">$</span> tg sync
          </p>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink-1">
            {t('emptyTitle')}
          </h2>
          <p className="max-w-prose text-sm leading-relaxed text-ink-2">{t('emptyText')}</p>
          <a
            href={channel.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-signal transition-colors hover:text-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
          >
            {t('emptyCta')}
            <ArrowUpRight className="h-3 w-3" aria-hidden />
          </a>
        </div>
      ) : (
        <div className="relative">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <DateSeparator
                label={group.label}
                weekday={group.weekday}
                count={group.posts.length}
              />
              <div>
                {group.posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    fresh={freshIds.has(post.id)}
                    edited={editedIds.has(post.id)}
                    onOpenMedia={openMedia}
                  />
                ))}
              </div>
            </section>
          ))}

          {visible < posts.length && (
            <div className="flex items-center gap-3 py-6">
              <span aria-hidden className="h-px flex-1 bg-hairline" />
              <button
                type="button"
                onClick={loadMore}
                className="group inline-flex items-center gap-2 rounded-full border border-hairline px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-2 transition-[border-color,color,transform] duration-300 hover:border-signal/40 hover:text-signal active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
              >
                {t('loadMore')}
                <span className="tabular-nums text-ink-3 transition-colors group-hover:text-signal/70">
                  {t('remaining', {count: posts.length - visible})}
                </span>
                <ChevronDown className="h-3 w-3 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden />
              </button>
              <span aria-hidden className="h-px flex-1 bg-hairline" />
            </div>
          )}

          {visible >= posts.length && (
            <div className="flex items-center gap-3 border-t border-hairline py-5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              <span aria-hidden className="h-1 w-1 rounded-full bg-signal/60" />
              {t('endOfFeed')}
              <span aria-hidden className="h-px flex-1 bg-hairline" />
              <a
                href={channel.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
              >
                t.me/{channel.channel}
              </a>
            </div>
          )}
        </div>
      )}

      {queued.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <button
            type="button"
            onClick={revealQueued}
            title={t('newPostsAction')}
            className="feed-new-pill pointer-events-auto inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-[var(--surface-solid)] px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-1 shadow-[var(--shadow-float)] backdrop-blur-xl transition-[border-color,transform] duration-300 hover:border-signal/50 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
          >
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-signal" />
            {t('newPosts', {count: queued.length})}
            <ArrowUp className="h-3.5 w-3.5 text-signal" aria-hidden />
          </button>
        </div>
      )}

      {lightbox && lightboxItems.length > 0 && (
        <Lightbox
          items={lightboxItems}
          index={lightboxIndex}
          caption={lightboxPost?.text}
          meta={lightboxMeta}
          postUrl={lightboxPost?.url}
          onClose={closeLightbox}
          onNavigate={navigateLightbox}
        />
      )}
    </div>
  );
}
