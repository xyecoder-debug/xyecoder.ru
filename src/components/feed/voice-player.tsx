'use client';

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowUpRight, Mic, Pause, Play} from 'lucide-react';
import type {FeedMedia} from '@/lib/feed';

const BAR_COUNT = 64;
const waveformCache = new Map<string, number[]>();

/** Deterministic neutral bar pattern: it never moves on its own. */
function fallbackWaveform(seed: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i += 1) {
    hash = Math.imul(hash ^ (hash >>> 13), 0x5bd1e995);
    hash ^= hash >>> 15;
    const base = 20 + ((hash >>> 0) % 52);
    const envelope = 0.6 + 0.4 * Math.sin((Math.PI * (i + 1)) / (BAR_COUNT + 1));
    bars.push(Math.round(base * envelope));
  }
  return bars;
}

/** Real peaks from the decoded audio, computed once per file and cached. */
async function decodeWaveform(src: string): Promise<number[] | null> {
  const cached = waveformCache.get(src);
  if (cached) return cached;
  const AudioContextCtor =
    typeof window !== 'undefined'
      ? window.AudioContext ??
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext
      : undefined;
  if (!AudioContextCtor) return null;
  const response = await fetch(src);
  if (!response.ok) return null;
  const data = await response.arrayBuffer();
  const context = new AudioContextCtor();
  try {
    const buffer = await context.decodeAudioData(data.slice(0));
    const channel = buffer.getChannelData(0);
    const block = Math.max(1, Math.floor(channel.length / BAR_COUNT));
    const stride = Math.max(1, Math.floor(block / 64));
    const peaks: number[] = [];
    for (let bar = 0; bar < BAR_COUNT; bar += 1) {
      const start = bar * block;
      const end = Math.min(channel.length, start + block);
      let peak = 0;
      for (let i = start; i < end; i += stride) peak = Math.max(peak, Math.abs(channel[i]));
      peaks.push(peak);
    }
    const max = Math.max(...peaks, 0.0001);
    const normalized = peaks.map((peak) => Math.max(6, Math.round((peak / max) * 100)));
    waveformCache.set(src, normalized);
    return normalized;
  } catch {
    return null;
  } finally {
    await context.close().catch(() => {});
  }
}

function clock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const minutes = Math.floor(safe / 60);
  const rest = Math.floor(safe % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

type Props = {
  media: FeedMedia;
  postUrl: string;
};

export function VoicePlayer({media, postUrl}: Props) {
  const t = useTranslations('feed');
  const audioRef = useRef<HTMLAudioElement>(null);
  const decodedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(media.duration ?? 0);
  const [decoded, setDecoded] = useState<number[] | null>(null);

  const bars = useMemo(
    () => media.waveform ?? decoded ?? fallbackWaveform(media.src || postUrl),
    [media.waveform, media.src, postUrl, decoded],
  );

  useEffect(() => {
    // The audio element may know a better duration than the markup.
    const audio = audioRef.current;
    if (!audio) return;
    const sync = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    };
    audio.addEventListener('loadedmetadata', sync);
    return () => audio.removeEventListener('loadedmetadata', sync);
  }, []);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
    } catch {
      return;
    }
    if (!decodedRef.current && !media.waveform && media.src) {
      decodedRef.current = true;
      const peaks = await decodeWaveform(media.src);
      if (peaks) setDecoded(peaks);
    }
  }, [media.src, media.waveform]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
    const value = Math.max(0, Math.min(max || 0, seconds));
    audio.currentTime = value;
    setCurrent(value);
  }, [duration]);

  const progress = duration > 0 ? Math.min(1, current / duration) : 0;
  const playedBars = Math.round(progress * bars.length);

  if (!media.src) {
    return (
      <a
        href={postUrl || undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 flex items-center gap-3 rounded-xl border border-hairline bg-surface-1 px-3.5 py-3 transition-colors hover:border-hairline-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
      >
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-2 text-signal"
        >
          <Mic className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
            {t('voice')}
            {media.duration ? ` · ${clock(media.duration)}` : ''}
          </span>
          <span className="mt-0.5 block truncate text-xs text-ink-2">{t('mediaUnavailable')}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden />
      </a>
    );
  }

  return (
    <figure className="mt-3 overflow-hidden rounded-xl border border-hairline bg-surface-1">
      <div className="flex items-center gap-3 px-3 py-2.5 sm:px-3.5">
        <button
          type="button"
          onClick={() => void toggle()}
          aria-label={playing ? t('pause') : t('play')}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-signal/40 bg-signal-soft text-signal transition-[transform,border-color] duration-200 hover:border-signal active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
        >
          {playing ? <Pause className="h-4 w-4 fill-current" aria-hidden /> : <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden />}
        </button>

        <div
          role="slider"
          tabIndex={0}
          aria-label={t('voiceSeek')}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(current)}
          aria-valuetext={`${clock(current)} / ${clock(duration)}`}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            if (rect.width <= 0 || duration <= 0) return;
            seekTo(((event.clientX - rect.left) / rect.width) * duration);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              seekTo(current + (event.key === 'ArrowLeft' ? -5 : 5));
            } else if (event.key === 'Home') {
              event.preventDefault();
              seekTo(0);
            } else if (event.key === 'End') {
              event.preventDefault();
              seekTo(duration);
            }
          }}
          className="group/wave flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-[2px] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/60"
        >
          {bars.map((height, index) => (
            <span
              key={index}
              aria-hidden
              style={{height: `${Math.max(8, Math.min(100, height))}%`}}
              className={`min-w-0 flex-1 transition-colors duration-150 ${
                index < playedBars ? 'bg-signal' : 'bg-ink-3/35 group-hover/wave:bg-ink-3/50'
              }`}
            />
          ))}
        </div>

        <span className="shrink-0 font-mono text-[10px] tabular-nums tracking-[0.06em] text-ink-3">
          {clock(current)} / {clock(duration)}
        </span>
      </div>
      <audio
        ref={audioRef}
        src={media.src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
      />
    </figure>
  );
}
