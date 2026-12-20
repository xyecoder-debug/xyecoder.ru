'use client';

import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {ArrowUpRight, Send, WifiOff} from 'lucide-react';
import {formatStamp, type FeedChannel} from '@/lib/feed';
import {useMotion} from '@/hooks/use-motion';

export type FeedSyncState = 'idle' | 'ok' | 'error';

type Props = {
  channel: FeedChannel;
  postCount: number;
  updatedAt: string;
  syncState: FeedSyncState;
};

export function ChannelHeader({channel, postCount, updatedAt, syncState}: Props) {
  const t = useTranslations('feed');
  const locale = useLocale();
  const {reduced} = useMotion();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const stamp = formatStamp(updatedAt, locale);

  return (
    <header className="mb-6 sm:mb-8">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-hairline pb-2">
        <span className="kicker flex items-center gap-2">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-signal" />
          {t('kicker')}
        </span>
        <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
          t.me/{channel.channel}
        </span>
      </div>

      <div className="flex items-start gap-4 sm:gap-5">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[1.05rem] border border-hairline bg-surface-2 sm:h-16 sm:w-16">
          {channel.avatar && !avatarFailed ? (
            <img
              src={channel.avatar}
              alt=""
              width={64}
              height={64}
              className="h-full w-full object-cover"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <span
              aria-hidden
              className="flex h-full w-full items-center justify-center font-mono text-lg text-signal"
            >
              x
            </span>
          )}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_0_var(--edge-highlight)]"
          />
          <span
            aria-hidden
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-solid)] bg-signal"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-[1.7rem] font-semibold leading-none tracking-[-0.03em] text-ink-1 sm:text-4xl">
              {channel.channelTitle}
            </h1>
            <a
              href={channel.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] tracking-[0.02em] text-ink-3 transition-colors hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50"
            >
              @{channel.channel}
            </a>
          </div>

          {channel.channelDescription && (
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-2">
              {channel.channelDescription}
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <a
              href={channel.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 rounded-full border border-hairline px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-2 transition-[border-color,color,transform] duration-300 hover:border-signal/40 hover:text-signal active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
            >
              <Send className="icon-micro h-3 w-3" aria-hidden />
              {t('openChannel')}
              <ArrowUpRight
                className="h-3 w-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden
              />
            </a>

            <span
              aria-live="polite"
              className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-2"
            >
              <span>{t('postsCount', {count: postCount})}</span>
              {stamp && (
                <>
                  <span aria-hidden>·</span>
                  <span className="truncate">{t('updatedAt', {date: stamp})}</span>
                </>
              )}
              {syncState === 'error' && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap text-ink-2">
                  <span aria-hidden>·</span>
                  <WifiOff className="h-3 w-3" aria-hidden />
                  {t('syncError')}
                </span>
              )}
              {syncState !== 'error' && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span aria-hidden>·</span>
                  <span
                    aria-hidden
                    className={`h-1 w-1 rounded-full ${
                      reduced ? 'bg-ink-3' : 'bg-signal animate-pulse'
                    }`}
                  />
                  {t('autoUpdate')}
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
