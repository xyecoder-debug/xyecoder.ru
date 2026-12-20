'use client';

import {useState, useEffect, useCallback} from 'react';
import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {LanguageSwitcher} from './language-switcher';
import {Sheet, SheetContent, SheetTitle, SheetTrigger} from '@/components/ui/sheet';
import {Button} from '@/components/ui/button';
import {FaGithub} from 'react-icons/fa';
import {Menu, Search, Send} from 'lucide-react';
import {Link, usePathname, useRouter} from '@/i18n/navigation';
import {InteractiveLogo} from '@/components/interactive-logo';
import {ThemeToggle} from '@/components/theme-toggle';
import {siteConfig} from '@/config/site';
import {MOTION_DURATIONS, MOTION_EASE, motionScrollBehavior} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

const sections = siteConfig.sections;

type NavbarProps = {
  thoughtsCount?: number;
};

export function Navbar({thoughtsCount = 0}: NavbarProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const {level, reduced, durationScale} = useMotion();
  const isHome = pathname === '/';
  const isThoughts = pathname.startsWith('/thoughts');
  const isFeed = pathname.startsWith('/feed');
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateActiveSection = useCallback(() => {
    if (!isHome) {
      setActiveSection(null);
      return;
    }
    const firstEl = document.getElementById(sections[0]);
    if (!firstEl || firstEl.getBoundingClientRect().top > window.innerHeight * 0.5) {
      setActiveSection(null);
      return;
    }
    const offsets = sections.map((id) => {
      const el = document.getElementById(id);
      if (!el) return {id, top: Infinity};
      return {id, top: Math.abs(el.getBoundingClientRect().top - 120)};
    });
    setActiveSection(offsets.reduce((a, b) => (a.top < b.top ? a : b)).id);
  }, [isHome]);

  useEffect(() => {
    window.addEventListener('scroll', updateActiveSection, {passive: true});
    updateActiveSection();
    return () => window.removeEventListener('scroll', updateActiveSection);
  }, [updateActiveSection]);

  function scrollTo(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({behavior: motionScrollBehavior(level)});
    } else {
      router.push(`/#${id}`);
    }
    setOpen(false);
  }

  const openPalette = () => window.dispatchEvent(new Event('xyecoder:palette'));

  const highlight = () => (
    <motion.span
      layoutId="nav-highlight"
      className="absolute inset-0 rounded-full border border-hairline-strong bg-surface-2 shadow-[inset_0_1px_0_0_var(--edge-highlight)]"
      transition={
        reduced
          ? {duration: MOTION_DURATIONS.micro}
          : {type: 'spring', stiffness: 400, damping: 34}
      }
      aria-hidden
    />
  );

  const linkClass = (active: boolean) =>
    `relative flex h-7 items-center rounded-full px-2.5 text-[12px] tracking-[-0.01em] transition-[color,background-color,transform] duration-200 active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-signal/50 ${
      active ? 'text-ink-1' : 'text-ink-2 hover:bg-surface-1 hover:text-ink-1'
    }`;

  return (
    <motion.nav
      initial={{opacity: 0, y: reduced ? 0 : -8}}
      animate={{opacity: 1, y: 0}}
      transition={{
        duration: (reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.base) * durationScale,
        ease: MOTION_EASE,
      }}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-5 md:pt-4"
    >
      <div className="relative mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 rounded-full border border-white/[0.08] bg-black/60 px-2 shadow-[var(--shadow-float)] backdrop-blur-2xl backdrop-saturate-150 transition-[border-color,background-color] duration-300 hover:border-white/15 md:h-13 md:px-3">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[var(--hairline-strong)] to-transparent"
        />

        <div className="flex min-w-0 items-center gap-1.5 md:gap-2">
          <InteractiveLogo />
          <span aria-hidden className="hidden h-3.5 w-px bg-hairline lg:block" />
          <div className="hidden items-center gap-0.5 lg:flex">
            {sections.map((s) => (
              <button key={s} type="button" onClick={() => scrollTo(s)} className={`${linkClass(activeSection === s)} cursor-pointer`}>
                {activeSection === s && highlight()}
                <span className="relative">{t(s)}</span>
              </button>
            ))}
            {thoughtsCount > 0 && (
              <Link href="/thoughts" className={linkClass(isThoughts)}>
                {isThoughts && highlight()}
                <span className="relative flex items-center gap-1.5">
                  {t('thoughts')}
                  <span className="font-mono text-[11px] tabular-nums text-brand-400">{thoughtsCount}</span>
                </span>
              </Link>
            )}
            <Link href="/feed" className={linkClass(isFeed)}>
              {isFeed && highlight()}
              <span className="relative">{t('feed')}</span>
            </Link>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={openPalette}
            aria-label={t('commandPalette')}
            title={t('commandPalette')}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-[color,background-color,transform] duration-200 outline-none hover:bg-surface-2 hover:text-signal active:scale-90 focus-visible:ring-2 focus-visible:ring-signal/50"
          >
            <Search size={14} />
          </button>
          <ThemeToggle />
          <span aria-hidden className="mx-0.5 hidden h-3.5 w-px bg-hairline sm:block" />
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          <div className="lg:hidden">
            {mounted ? (
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full text-ink-1 hover:bg-surface-2 hover:text-ink-1"
                    aria-label="Menu"
                  >
                    <Menu className="h-[18px] w-[18px]" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  aria-describedby={undefined}
                  className="w-[86%] max-w-sm border-l border-hairline bg-black/90 px-5 backdrop-blur-2xl"
                >
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <div className="mt-8 flex flex-col">
                    {sections.map((s, i) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => scrollTo(s)}
                        className={`group flex items-baseline gap-4 border-b border-hairline py-3 text-start text-lg tracking-[-0.02em] transition-colors ${
                          activeSection === s ? 'text-signal' : 'text-ink-2 hover:text-ink-1'
                        }`}
                      >
                        <span className="font-mono text-[11px] tabular-nums text-ink-3">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {t(s)}
                      </button>
                    ))}
                    {thoughtsCount > 0 && (
                      <Link
                        href="/thoughts"
                        onClick={() => setOpen(false)}
                        className={`group flex items-baseline gap-4 border-b border-hairline py-3 text-lg tracking-[-0.02em] transition-colors ${
                          isThoughts ? 'text-signal' : 'text-ink-2 hover:text-ink-1'
                        }`}
                      >
                        <span className="font-mono text-[11px] tabular-nums text-ink-3">
                          {String(sections.length + 1).padStart(2, '0')}
                        </span>
                        {t('thoughts')}
                        <span className="font-mono text-xs text-brand-400">{thoughtsCount}</span>
                      </Link>
                    )}
                    <Link
                      href="/feed"
                      onClick={() => setOpen(false)}
                      className={`group flex items-baseline gap-4 border-b border-hairline py-3 text-lg tracking-[-0.02em] transition-colors ${
                        isFeed ? 'text-signal' : 'text-ink-2 hover:text-ink-1'
                      }`}
                    >
                      <span className="font-mono text-[11px] tabular-nums text-ink-3">
                        {String(sections.length + (thoughtsCount > 0 ? 2 : 1)).padStart(2, '0')}
                      </span>
                      {t('feed')}
                    </Link>
                  </div>

                  <div className="mt-6 border-t border-hairline pt-5 sm:hidden">
                    <LanguageSwitcher />
                  </div>

                  <div className="mt-auto flex items-center gap-2 border-t border-hairline pt-5">
                    <a
                      href={siteConfig.social.telegramChannel}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full p-2 text-ink-2 transition-colors hover:bg-surface-2 hover:text-signal"
                      aria-label="Telegram"
                    >
                      <Send size={16} />
                    </a>
                    <a
                      href={siteConfig.social.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full p-2 text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink-1"
                      aria-label="GitHub"
                    >
                      <FaGithub size={17} />
                    </a>
                  </div>
                </SheetContent>
              </Sheet>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full text-ink-1"
                aria-label="Menu"
                disabled
              >
                <Menu className="h-[18px] w-[18px]" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.nav>
  );
}
