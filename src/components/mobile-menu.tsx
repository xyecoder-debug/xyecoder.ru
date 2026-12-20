'use client';

import {useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent} from 'react';
import {useTranslations} from 'next-intl';
import {AnimatePresence, motion} from 'framer-motion';
import {Dialog as DialogPrimitive} from 'radix-ui';
import {ChevronRight, Send} from 'lucide-react';
import {FaGithub} from 'react-icons/fa';
import {LanguageSwitcher} from './language-switcher';
import {siteConfig} from '@/config/site';
import {Link, usePathname} from '@/i18n/navigation';
import {MOTION_DURATIONS, MOTION_EASE, motionDuration} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

// Swipe-to-dismiss: raw pointer travel, or a short travel with enough speed.
const CLOSE_OFFSET = 88;
const CLOSE_VELOCITY = 520;
const CLOSE_VELOCITY_OFFSET = 28;
// Resistance while pulling past the panel edge (0 = frozen, 1 = follows 1:1).
const DRAG_ELASTIC = 0.55;
// Row reveal: one even wave, short uniform step, capped so the last row
// starts almost with the first. Seconds.
const ROW_STAGGER = 0.024;
const ROW_STAGGER_MAX = 0.12;
// Exit is a single quick slide and never waits for the row wave.
const EXIT_DURATION = 0.18;

type MobileMenuProps = {
  sections: readonly string[];
  thoughtsCount?: number;
  activeSection: string | null;
  onSelectSection: (id: string) => void;
};

type MenuEntry = {
  id: string;
  label: string;
  active: boolean;
  badge?: number;
  href?: string;
};

const triggerLine =
  'absolute left-0 h-[1.5px] w-full rounded-full bg-current transition-[transform,opacity,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]';

const rowClass =
  'group relative flex w-full items-center gap-3 px-4 py-3 text-start outline-none transition-colors duration-200 hover:bg-surface-1 focus-visible:bg-surface-2 focus-visible:ring-1 focus-visible:ring-signal/40 focus-visible:ring-inset';

const socialClass =
  'flex h-8 w-8 items-center justify-center rounded-full text-ink-2 transition-[color,background-color,transform] duration-200 hover:bg-surface-2 hover:text-signal active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40';

function RowBody({entry, index}: {entry: MenuEntry; index: number}) {
  return (
    <>
      {entry.active && (
        <span
          aria-hidden
          className="absolute inset-y-2 left-0 w-[2px] bg-signal shadow-[0_0_10px_var(--signal-glow)]"
        />
      )}
      <span
        className={`w-5 shrink-0 font-mono text-[10px] tabular-nums tracking-[0.08em] transition-colors duration-200 ${
          entry.active ? 'text-signal' : 'text-ink-3 group-hover:text-ink-2'
        }`}
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <span
        className={`flex-1 text-[16px] leading-none tracking-[-0.01em] transition-colors duration-200 ${
          entry.active ? 'text-signal' : 'text-ink-2 group-hover:text-ink-1'
        }`}
      >
        {entry.label}
      </span>
      {typeof entry.badge === 'number' && (
        <span className="font-mono text-[10px] tabular-nums text-brand-400">{entry.badge}</span>
      )}
      <span aria-hidden className="flex w-4 shrink-0 items-center justify-center">
        {entry.active ? (
          <span className="h-1.5 w-1.5 bg-signal shadow-[0_0_8px_var(--signal-glow)]" />
        ) : (
          <ChevronRight
            size={12}
            className="text-ink-3 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
          />
        )}
      </span>
    </>
  );
}

export function MobileMenu({
  sections,
  thoughtsCount = 0,
  activeSection,
  onSelectSection,
}: MobileMenuProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const {reduced, durationScale} = useMotion();
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastDragEndRef = useRef(0);

  const isThoughts = pathname.startsWith('/thoughts');
  const isFeed = pathname.startsWith('/feed');

  // A route change should never leave the menu hanging open.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // The panel is portaled to <body>, so the lg:hidden wrapper cannot hide it:
  // close it once the desktop navbar takes over.
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    function onChange() {
      if (media.matches) setOpen(false);
    }
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  // Ctrl/Cmd+K opens the command palette on top; the menu should step aside.
  useEffect(() => {
    function onPalette() {
      setOpen(false);
    }
    window.addEventListener('xyecoder:palette', onPalette);
    return () => window.removeEventListener('xyecoder:palette', onPalette);
  }, []);

  const entries: MenuEntry[] = [
    ...sections.map((section) => ({
      id: section,
      label: t(section),
      active: activeSection === section,
    })),
    ...(thoughtsCount > 0
      ? [
          {
            id: 'thoughts',
            label: t('thoughts'),
            active: isThoughts,
            badge: thoughtsCount,
            href: '/thoughts',
          },
        ]
      : []),
    {id: 'feed', label: t('feed'), active: isFeed, href: '/feed'},
  ];

  // Entry/exit only animate transform (and opacity under minimal motion):
  // compositor-friendly, no scale, no blur, no re-rasterized layer.
  const entryDuration = motionDuration(
    reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.base,
    durationScale,
  );
  const exitDuration = motionDuration(
    reduced ? MOTION_DURATIONS.micro : EXIT_DURATION,
    durationScale,
  );
  const overlayDuration = motionDuration(
    reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.fast,
    durationScale,
  );
  const rowDuration = motionDuration(
    reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.fast,
    durationScale,
  );

  // Rows are plain CSS keyframes (see globals.css): no per-frame JS, only
  // transform/opacity, one even wave with a capped uniform step.
  function rowStyle(index: number): CSSProperties {
    return {
      '--row-duration': `${rowDuration}s`,
      '--row-delay': `${reduced ? 0 : Math.min(index * ROW_STAGGER, ROW_STAGGER_MAX) * durationScale}s`,
    } as CSSProperties;
  }

  function close() {
    setOpen(false);
  }

  // A drag that ends on a link must not also activate it: swallow the click
  // that immediately follows the gesture, but only that one.
  function onClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (performance.now() - lastDragEndRef.current < 180) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={open ? 'Close menu' : 'Menu'}
          data-mobile-menu-trigger
          className="group relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-1 outline-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.9] focus-visible:ring-2 focus-visible:ring-signal/50"
        >
          <span
            aria-hidden
            className="absolute inset-1 rounded-full border border-transparent bg-transparent transition-[background-color,border-color] duration-300 group-hover:bg-surface-2 group-data-[state=open]:border-hairline group-data-[state=open]:bg-surface-2"
          />
          <span aria-hidden className="relative block h-[18px] w-[18px]">
            <span className={`${triggerLine} top-[3px] group-data-[state=open]:translate-y-[5px] group-data-[state=open]:rotate-45`} />
            <span className={`${triggerLine} top-1/2 -translate-y-1/2 group-data-[state=open]:scale-x-0 group-data-[state=open]:opacity-0`} />
            <span className={`${triggerLine} bottom-[3px] group-data-[state=open]:-translate-y-[5px] group-data-[state=open]:-rotate-45`} />
          </span>
        </button>
      </DialogPrimitive.Trigger>

      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                key="overlay"
                data-mobile-menu-overlay
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: overlayDuration, ease: MOTION_EASE}}
                className="fixed inset-0 z-40 bg-black/45 data-[state=closed]:pointer-events-none"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                contentRef.current?.focus();
              }}
            >
              <motion.div
                key="panel"
                ref={contentRef}
                tabIndex={-1}
                data-mobile-menu
                drag="x"
                dragConstraints={{left: 0, right: 0}}
                dragElastic={DRAG_ELASTIC}
                dragMomentum={false}
                dragDirectionLock
                dragTransition={{bounceStiffness: 620, bounceDamping: 40}}
                onDragStart={() => {
                  lastDragEndRef.current = 0;
                }}
                onDragEnd={(_, info) => {
                  lastDragEndRef.current = performance.now();
                  if (
                    info.offset.x > CLOSE_OFFSET ||
                    (info.offset.x > CLOSE_VELOCITY_OFFSET && info.velocity.x > CLOSE_VELOCITY)
                  ) {
                    close();
                  }
                }}
                onClickCapture={onClickCapture}
                initial={reduced ? {opacity: 0} : {opacity: 1, x: '100%'}}
                animate={{opacity: 1, x: 0}}
                exit={
                  reduced
                    ? {opacity: 0, transition: {duration: exitDuration, ease: MOTION_EASE}}
                    : {x: '100%', transition: {duration: exitDuration, ease: MOTION_EASE}}
                }
                transition={{duration: entryDuration, ease: MOTION_EASE}}
                style={{touchAction: 'pan-y', willChange: 'transform'}}
                className="fixed inset-y-0 right-0 z-50 flex h-dvh w-[min(88vw,360px)] flex-col overflow-hidden rounded-l-[20px] border-l border-hairline bg-[var(--surface-solid)] text-ink-1 shadow-[var(--shadow-float)] outline-none data-[state=closed]:pointer-events-none"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-[linear-gradient(180deg,var(--edge-highlight),transparent)]"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-signal/50 to-transparent"
                />

                <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>

                {/* Header: mono kicker, item count, close affordance. */}
                <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 pb-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className="h-1.5 w-1.5 shrink-0 bg-signal shadow-[0_0_8px_var(--signal-glow)]" />
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-2">
                      nav
                    </span>
                    <span aria-hidden className="h-3 w-px bg-hairline" />
                    <span className="font-mono text-[10px] tabular-nums tracking-[0.08em] text-ink-3">
                      [{String(entries.length).padStart(2, '0')}]
                    </span>
                  </div>
                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      aria-label="Close menu"
                      className="flex h-6 items-center justify-center rounded-[5px] border border-hairline bg-surface-1 px-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3 transition-[color,border-color,background-color,transform] duration-200 hover:border-hairline-strong hover:bg-surface-2 hover:text-ink-1 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
                    >
                      esc
                    </button>
                  </DialogPrimitive.Close>
                </div>

                {/* Scrollable body: the nav index plus the language capsule. */}
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
                  <nav aria-label="Menu" className="border-t border-hairline">
                    <ul>
                      {entries.map((entry, index) => (
                        <li
                          key={entry.id}
                          style={rowStyle(index)}
                          className="mobile-menu-row border-b border-hairline last:border-b-0"
                        >
                          {entry.href ? (
                            <Link
                              href={entry.href}
                              onClick={close}
                              aria-current={entry.active ? 'page' : undefined}
                              className={rowClass}
                            >
                              <RowBody entry={entry} index={index} />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                close();
                                // Let the scroll lock release before scrolling.
                                requestAnimationFrame(() => onSelectSection(entry.id));
                              }}
                              className={rowClass}
                            >
                              <RowBody entry={entry} index={index} />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </nav>

                  <div
                    style={rowStyle(entries.length)}
                    className="mobile-menu-row mt-auto border-t border-hairline px-4 py-3 sm:hidden"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-3">
                        lang
                      </span>
                      <LanguageSwitcher />
                    </div>
                  </div>
                </div>

                {/* Footer: socials plus the dismiss hints. */}
                <div
                  style={rowStyle(entries.length + 1)}
                  className="mobile-menu-row flex shrink-0 items-center justify-between gap-3 border-t border-hairline px-4 py-3"
                >
                  <div className="flex items-center gap-1">
                    <a
                      href={siteConfig.social.telegramChannel}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Telegram"
                      className={socialClass}
                    >
                      <Send size={14} />
                    </a>
                    <a
                      href={siteConfig.social.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="GitHub"
                      className={socialClass}
                    >
                      <FaGithub size={14} />
                    </a>
                  </div>
                  <span
                    aria-hidden
                    className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-3"
                  >
                    esc · swipe →
                  </span>
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
