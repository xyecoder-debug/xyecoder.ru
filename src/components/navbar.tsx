'use client';

import {useState, useEffect, useCallback} from 'react';
import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {LanguageSwitcher} from './language-switcher';
import {Sheet, SheetContent, SheetTrigger} from '@/components/ui/sheet';
import {Button} from '@/components/ui/button';
import {FaGithub} from 'react-icons/fa';
import {Menu, Search, Send} from 'lucide-react';
import {Link, usePathname, useRouter} from '@/i18n/navigation';
import {InteractiveLogo} from '@/components/interactive-logo';
import {ThemeToggle} from '@/components/theme-toggle';
import {siteConfig} from '@/config/site';
import {motionScrollBehavior} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

const sections = siteConfig.sections;

type NavbarProps = {
  thoughtsCount?: number;
};

export function Navbar({thoughtsCount = 0}: NavbarProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const {level, reduced} = useMotion();
  const isHome = pathname === '/';
  const isThoughts = pathname.startsWith('/thoughts');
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
      className="absolute inset-0 rounded-full bg-white/[0.08]"
      transition={reduced ? {duration: 0.15} : {type: 'spring', stiffness: 400, damping: 34}}
      aria-hidden
    />
  );

  const linkClass = (active: boolean) =>
    `relative flex h-8 items-center rounded-full px-3 text-sm transition-colors ${
      active ? 'text-white' : 'text-white/55 hover:text-white/85'
    }`;

  return (
    <nav className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-4 md:pt-4">
      <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-3 rounded-full border border-white/10 bg-black/60 px-3 shadow-[0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl md:h-14 md:px-4">
        <div className="flex min-w-0 items-center gap-2 md:gap-4">
          <InteractiveLogo />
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
                  <span className="font-mono text-[10px] text-brand-400/80">{thoughtsCount}</span>
                </span>
              </Link>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={openPalette}
            aria-label={t('commandPalette')}
            title={t('commandPalette')}
            className="cursor-pointer p-1.5 text-white/50 transition-colors hover:text-brand-400"
          >
            <Search size={15} />
          </button>
          <ThemeToggle />
          <div className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          <div className="lg:hidden">
            {mounted ? (
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-white" aria-label="Menu">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="border-white/10 bg-black px-6">
                  <div className="mt-8 flex flex-col gap-4">
                    {sections.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => scrollTo(s)}
                        className={`text-start text-lg transition-colors ${
                          activeSection === s ? 'text-brand-400' : 'text-white/55 hover:text-white/85'
                        }`}
                      >
                        {t(s)}
                      </button>
                    ))}
                    {thoughtsCount > 0 && (
                      <Link
                        href="/thoughts"
                        onClick={() => setOpen(false)}
                        className={`inline-flex items-center gap-2 text-lg transition-colors ${
                          isThoughts ? 'text-brand-400' : 'text-white/55 hover:text-white/85'
                        }`}
                      >
                        {t('thoughts')}
                        <span className="font-mono text-xs text-brand-400/80">{thoughtsCount}</span>
                      </Link>
                    )}
                  </div>

                  <div className="mt-8 border-t border-white/10 pt-6 sm:hidden">
                    <LanguageSwitcher />
                  </div>

                  <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-6">
                    <a href={siteConfig.social.telegramChannel} target="_blank" rel="noopener noreferrer" className="p-2 text-white/60 transition-colors hover:text-brand-400" aria-label="Telegram">
                      <Send size={17} />
                    </a>
                    <a href={siteConfig.social.github} target="_blank" rel="noopener noreferrer" className="p-2 text-white/60 transition-colors hover:text-white" aria-label="GitHub">
                      <FaGithub size={18} />
                    </a>
                  </div>
                </SheetContent>
              </Sheet>
            ) : (
              <Button variant="ghost" size="icon" className="h-8 w-8 text-white" aria-label="Menu" disabled>
                <Menu className="h-5 w-5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
