'use client';

import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {useTranslations, useLocale} from 'next-intl';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowUpRight,
  Cat,
  Check,
  CloudRain,
  Copy,
  Languages,
  Moon,
  PartyPopper,
  Quote,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Terminal,
  ScrollText,
} from 'lucide-react';
import {FaGithub} from 'react-icons/fa';
import {usePathname, useRouter} from '@/i18n/navigation';
import {siteConfig} from '@/config/site';
import {toggleTheme} from '@/lib/effects';
import {motionScrollBehavior, setMotionMode} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';
import {EASTER_EGG_IDS, runEasterEgg, type EasterEggId} from '@/components/easter-eggs/bus';

const EGG_ICONS: Record<EasterEggId, ReactNode> = {
  glitch: <Sparkles size={15} />,
  reboot: <RotateCcw size={15} />,
  rain: <CloudRain size={15} />,
  party: <PartyPopper size={15} />,
  fortune: <Quote size={15} />,
  credits: <ScrollText size={15} />,
};

type Action = {
  id: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  keywords: string;
  run: () => void;
};

export function CommandPalette() {
  const t = useTranslations('palette');
  const tEgg = useTranslations('easterEggs');
  const nav = useTranslations('nav');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const {level, durationScale} = useMotion();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [flash, setFlash] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === 'Escape') setOpen(false);
    }
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('xyecoder:palette', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('xyecoder:palette', onOpen);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      setFlash('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const actions = useMemo<Action[]>(() => {
    const go = (id: string) => {
      close();
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({behavior: motionScrollBehavior(level)});
        else router.push(`/#${id}`);
      });
    };
    const section = (id: string, icon: ReactNode): Action => ({
      id: `go-${id}`,
      label: nav(id),
      hint: t('sectionHint'),
      icon,
      keywords: `${id} section navigate`,
      run: () => go(id),
    });

    return [
      ...siteConfig.sections.map((id) => section(id, <ArrowUpRight size={15} />)),
      {
        id: 'notes',
        label: nav('thoughts'),
        icon: <Terminal size={15} />,
        keywords: 'notes thoughts articles blog',
        run: () => {
          close();
          router.push('/thoughts');
        },
      },
      {
        id: 'theme',
        label: t('theme'),
        icon: <Moon size={15} />,
        keywords: 'theme light dark appearance',
        run: () => {
          toggleTheme();
          close();
        },
      },
      {
        id: 'motion-full',
        label: t('motionFull'),
        icon: <Sparkles size={15} />,
        keywords: 'motion animation reduce full minimal system',
        run: () => {
          setMotionMode('full');
          close();
        },
      },
      {
        id: 'motion-minimal',
        label: t('motionMinimal'),
        icon: <Sparkles size={15} />,
        keywords: 'motion animation reduce full minimal system',
        run: () => {
          setMotionMode('minimal');
          close();
        },
      },
      {
        id: 'motion-system',
        label: t('motionSystem'),
        icon: <Sparkles size={15} />,
        keywords: 'motion animation reduce full minimal system',
        run: () => {
          setMotionMode('system');
          close();
        },
      },
      {
        id: 'fx-pulse',
        label: t('fxPulse'),
        icon: <Sparkles size={15} />,
        keywords: 'fx effects pulse burst ambient animation signal',
        run: () => {
          window.dispatchEvent(new CustomEvent<string>('xyecoder:fx', {detail: 'pulse'}));
          close();
        },
      },
      {
        id: 'cat',
        label: t('cat'),
        icon: <Cat size={15} />,
        keywords: 'cat mascot about',
        run: () => go('about'),
      },
      {
        id: 'language',
        label: t('language'),
        icon: <Languages size={15} />,
        keywords: 'language locale english russian',
        run: () => {
          close();
          router.replace(pathname, {locale: locale === 'ru' ? 'en' : 'ru'});
        },
      },
      {
        id: 'email',
        label: t('copyEmail'),
        icon: <Copy size={15} />,
        keywords: 'email copy contact mail',
        run: () => {
          navigator.clipboard?.writeText(siteConfig.email).catch(() => {});
          setFlash(t('copied'));
          if (flashTimer.current) clearTimeout(flashTimer.current);
          flashTimer.current = setTimeout(() => setFlash(''), 1800);
        },
      },
      {
        id: 'github',
        label: 'GitHub',
        icon: <FaGithub size={15} />,
        keywords: 'github code profile',
        run: () => {
          close();
          window.open(siteConfig.social.github, '_blank', 'noopener');
        },
      },
      {
        id: 'telegram',
        label: 'Telegram',
        icon: <Send size={15} />,
        keywords: 'telegram channel contact',
        run: () => {
          close();
          window.open(siteConfig.social.telegramChannel, '_blank', 'noopener');
        },
      },
      ...EASTER_EGG_IDS.map((id) => ({
        id: `egg-${id}`,
        label: tEgg(id),
        icon: EGG_ICONS[id],
        keywords: `easter egg secret hidden ${id}`,
        run: () => {
          runEasterEgg(id);
          close();
        },
      })),
    ];
  }, [close, level, locale, nav, pathname, router, t, tEgg]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((action) => `${action.label} ${action.keywords}`.toLowerCase().includes(q));
  }, [actions, query]);

  const active = Math.min(index, Math.max(0, filtered.length - 1));

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIndex((value) => (filtered.length ? (value + 1) % filtered.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIndex((value) => (filtered.length ? (value - 1 + filtered.length) % filtered.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      filtered[active]?.run();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.15 * durationScale}}
            className="fixed inset-0 z-[99997] bg-black/60 backdrop-blur-sm"
            onClick={close}
          />
          <motion.div
            initial={{opacity: 0, y: -8, scale: 0.98}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: -8, scale: 0.98}}
            transition={{duration: 0.16 * durationScale, ease: [0.16, 1, 0.3, 1]}}
            className="pointer-events-none fixed inset-x-0 top-[12vh] z-[99998] flex justify-center px-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('title')}
              className="pointer-events-auto w-full max-w-lg overflow-hidden rounded-xl border border-white/10 bg-[#0c0c0c] shadow-2xl shadow-brand-500/10"
            >
              <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
                <Search size={15} className="shrink-0 text-brand-400/80" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setIndex(0);
                  }}
                  onKeyDown={onKeyDown}
                  placeholder={t('placeholder')}
                  aria-label={t('placeholder')}
                  className="min-w-0 flex-1 bg-transparent font-mono text-sm text-white outline-none placeholder:text-white/35"
                />
                <kbd className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/35">Esc</kbd>
              </div>

              <div className="max-h-[320px] overflow-y-auto p-2">
                {filtered.length === 0 && <p className="px-3 py-6 text-center text-sm text-white/35">{t('empty')}</p>}
                {filtered.map((action, i) => (
                  <button
                    key={action.id}
                    type="button"
                    onMouseEnter={() => setIndex(i)}
                    onClick={action.run}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                      i === active ? 'bg-[var(--surface-3)] text-white' : 'text-white/60 hover:bg-[var(--surface-2)]'
                    }`}
                  >
                    <span className={`shrink-0 ${i === active ? 'text-brand-400' : 'text-white/40'}`}>{action.icon}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{action.label}</span>
                    {action.hint && <span className="shrink-0 font-mono text-[10px] text-white/35">{action.hint}</span>}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2 font-mono text-[10px] text-white/40">
                <span className="flex items-center gap-3">
                  <span>↑↓ {t('navigate')}</span>
                  <span>↵ {t('select')}</span>
                </span>
                <span className="flex items-center gap-1 text-brand-400/80">
                  {flash && <Check size={11} />}
                  {flash || 'Ctrl K'}
                </span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
