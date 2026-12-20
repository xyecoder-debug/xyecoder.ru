'use client';

import {useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {ArrowUpRight, ChevronLeft, ChevronRight, X} from 'lucide-react';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS, MOTION_EASE, motionDuration} from '@/lib/motion';

export type LightboxItem = {
  src: string;
  width: number;
  height: number;
};

type Props = {
  items: LightboxItem[];
  index: number;
  caption?: string;
  meta?: string;
  postUrl?: string;
  onClose: () => void;
  onNavigate: (direction: number) => void;
};

const controlClass =
  'flex items-center justify-center rounded-full border border-[rgba(255,255,255,0.16)] bg-[rgba(8,10,9,0.55)] text-[rgba(255,255,255,0.85)] transition-[border-color,color,transform] duration-200 hover:border-[rgba(255,255,255,0.32)] hover:text-[#34d399] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(52,211,153,0.6)]';

export function Lightbox({items, index, caption, meta, postUrl, onClose, onNavigate}: Props) {
  const t = useTranslations('feed');
  const {durationScale} = useMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pointerStart = useRef<{x: number; y: number} | null>(null);

  const total = items.length;
  const safeIndex = total > 0 ? Math.min(Math.max(0, index), total - 1) : 0;
  const item = items[safeIndex];
  const duration = motionDuration(MOTION_DURATIONS.fast, durationScale);

  // Move focus into the dialog, then give it back to the opener on close.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      previous?.focus?.({preventScroll: true});
    };
  }, []);

  // Keyboard: Esc closes, arrows navigate, Tab stays inside the dialog.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (items.length <= 1) return;
        event.preventDefault();
        onNavigate(event.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [items.length, onClose, onNavigate]);

  // Lock the page behind the viewer.
  useEffect(() => {
    const body = document.body;
    const root = document.documentElement;
    const previousBody = body.style.overflow;
    const previousRoot = root.style.overflow;
    body.style.overflow = 'hidden';
    root.style.overflow = 'hidden';
    return () => {
      body.style.overflow = previousBody;
      root.style.overflow = previousRoot;
    };
  }, []);

  if (!item || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('lightbox.dialog')}
      aria-describedby={caption ? 'feed-lightbox-caption' : undefined}
      className="feed-lightbox fixed inset-0 z-[120] flex h-[100dvh] flex-col"
    >
      <motion.div
        aria-hidden
        onClick={onClose}
        initial={{opacity: 0}}
        animate={{opacity: 1}}
        transition={{duration, ease: MOTION_EASE}}
        className="absolute inset-0 bg-[rgba(3,5,4,0.9)] backdrop-blur-sm"
      />

      <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[rgba(255,255,255,0.55)] tabular-nums">
          {total > 1 ? t('lightbox.counter', {index: safeIndex + 1, total}) : t('lightbox.dialog')}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t('lightbox.close')}
          className={`${controlClass} h-9 w-9`}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div
        className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16"
        onPointerDown={(event) => {
          pointerStart.current = {x: event.clientX, y: event.clientY};
        }}
        onPointerUp={(event) => {
          const start = pointerStart.current;
          pointerStart.current = null;
          if (!start || total <= 1) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) onNavigate(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          pointerStart.current = null;
        }}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={() => onNavigate(-1)}
            aria-label={t('lightbox.previous')}
            className={`${controlClass} absolute left-2 top-1/2 z-10 h-10 w-10 -translate-y-1/2 sm:left-6`}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
        )}

        <motion.img
          key={`${item.src}-${safeIndex}`}
          src={item.src}
          alt=""
          width={item.width || undefined}
          height={item.height || undefined}
          draggable={false}
          initial={{opacity: 0, scale: 0.985}}
          animate={{opacity: 1, scale: 1}}
          transition={{duration, ease: MOTION_EASE}}
          className="h-auto w-auto max-h-full max-w-full select-none object-contain"
        />

        {total > 1 && (
          <button
            type="button"
            onClick={() => onNavigate(1)}
            aria-label={t('lightbox.next')}
            className={`${controlClass} absolute right-2 top-1/2 z-10 h-10 w-10 -translate-y-1/2 sm:right-6`}
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>

      <div className="relative z-10 px-4 pb-4 pt-2 sm:px-6 sm:pb-6">
        {caption && (
          <p
            id="feed-lightbox-caption"
            className="feed-readable mx-auto max-h-24 max-w-3xl overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-[rgba(255,255,255,0.72)]"
          >
            {caption}
          </p>
        )}

        <div className="mx-auto mt-2 flex max-w-3xl items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[rgba(255,255,255,0.45)]">
          <span className="min-w-0 truncate">{meta}</span>
          {postUrl && (
            <a
              href={postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 transition-colors hover:text-[#34d399] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(52,211,153,0.6)]"
            >
              {t('openPost')}
              <ArrowUpRight className="h-3 w-3" aria-hidden />
            </a>
          )}
        </div>

        {total > 1 && (
          <div
            role="group"
            aria-label={t('lightbox.thumbnails')}
            className="mx-auto mt-3 flex max-w-3xl gap-1.5 overflow-x-auto pb-1"
          >
            {items.map((thumb, i) => (
              <button
                key={`${thumb.src}-${i}`}
                type="button"
                onClick={() => onNavigate(i - safeIndex)}
                aria-label={t('lightbox.goTo', {index: i + 1})}
                aria-current={i === safeIndex ? 'true' : undefined}
                className={`h-11 w-11 shrink-0 overflow-hidden rounded-md border transition-[opacity,border-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(52,211,153,0.6)] ${
                  i === safeIndex
                    ? 'border-[#34d399] opacity-100'
                    : 'border-[rgba(255,255,255,0.14)] opacity-50 hover:opacity-90'
                }`}
              >
                <img
                  src={thumb.src}
                  alt=""
                  width={44}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
