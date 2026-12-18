'use client';

import {useState, useEffect, useCallback} from 'react';
import {useTranslations} from 'next-intl';
import {LanguageSwitcher} from './language-switcher';
import {Sheet, SheetContent, SheetTrigger} from '@/components/ui/sheet';
import {Button} from '@/components/ui/button';
import {FaGithub} from 'react-icons/fa';
import {Menu, Search, Send} from 'lucide-react';
import {Link, usePathname, useRouter} from '@/i18n/navigation';
import {InteractiveLogo} from '@/components/interactive-logo';
import {ThemeToggle} from '@/components/theme-toggle';
import {siteConfig} from '@/config/site';

const sections = siteConfig.sections;

type NavbarProps = {
  thoughtsCount?: number;
};

export function Navbar({thoughtsCount = 0}: NavbarProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === '/';
  const isThoughts = pathname.startsWith('/thoughts');
  const isPlayground = pathname.startsWith('/playground');
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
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
      return {id, top: Math.abs(el.getBoundingClientRect().top - 100)};
    });
    const footer = document.getElementById('contact');
    if (footer && footer.getBoundingClientRect().top < window.innerHeight * 0.5) {
      setActiveSection(null);
      return;
    }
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
      el.scrollIntoView({behavior: 'smooth'});
    } else {
      router.push(`/#${id}`);
    }
    setOpen(false);
  }

  const openPalette = () => window.dispatchEvent(new Event('xyecoder:palette'));

  const linkClass = (active: boolean) =>
    `relative font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${
      active ? 'text-brand-400' : 'text-white/45 hover:text-white/80'
    }`;

  return (
    <nav
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
        scrolled ? 'border-b border-white/10 bg-black/70 backdrop-blur-xl' : 'border-b border-transparent'
      }`}
    >
      <div className="mx-auto hidden h-14 max-w-6xl items-center justify-between gap-6 px-6 lg:flex">
        <div className="flex min-w-0 items-center gap-8 xl:gap-10">
          <InteractiveLogo />
          <div className="flex items-center gap-5 xl:gap-6">
            {sections.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => scrollTo(s)}
                className={`${linkClass(activeSection === s)} group cursor-pointer`}
              >
                {t(s)}
                <span
                  className={`absolute -bottom-2 left-0 h-px bg-brand-400 transition-all duration-300 ${
                    activeSection === s ? 'w-full' : 'w-0 group-hover:w-full'
                  }`}
                />
              </button>
            ))}
            <Link href="/playground" className={linkClass(isPlayground)}>
              {t('playground')}
            </Link>
            {thoughtsCount > 0 && (
              <Link href="/thoughts" className={linkClass(isThoughts)}>
                {t('thoughts')}
                <span className="ml-1 align-super font-mono text-[9px] text-brand-400/80">{thoughtsCount}</span>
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
            className="cursor-pointer p-1.5 text-white/45 transition-colors hover:text-brand-400"
          >
            <Search size={14} />
          </button>
          <ThemeToggle />
          <div className="mx-2 h-4 w-px bg-white/10" />
          <LanguageSwitcher />
        </div>
      </div>

      <div className="flex h-14 items-center justify-between px-4 lg:hidden">
        <Link href="/" className="font-mono text-sm font-semibold tracking-tight">
          xyecoder<span className="text-brand-400">.ru</span>
        </Link>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openPalette}
            aria-label={t('commandPalette')}
            className="cursor-pointer p-1.5 text-white/55 transition-colors hover:text-brand-400"
          >
            <Search size={16} />
          </button>
          <ThemeToggle />
          {mounted ? (
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-white" aria-label="Menu">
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
                        activeSection === s ? 'text-brand-400' : 'text-white/50 hover:text-white/80'
                      }`}
                    >
                      {t(s)}
                    </button>
                  ))}
                  <Link
                    href="/playground"
                    onClick={() => setOpen(false)}
                    className={`text-lg transition-colors ${isPlayground ? 'text-brand-400' : 'text-white/50 hover:text-white/80'}`}
                  >
                    {t('playground')}
                  </Link>
                  {thoughtsCount > 0 && (
                    <Link
                      href="/thoughts"
                      onClick={() => setOpen(false)}
                      className={`inline-flex items-center gap-2 text-lg transition-colors ${
                        isThoughts ? 'text-brand-400' : 'text-white/50 hover:text-white/80'
                      }`}
                    >
                      {t('thoughts')}
                      <span className="font-mono text-xs text-brand-400/80">{thoughtsCount}</span>
                    </Link>
                  )}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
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
            <Button variant="ghost" size="icon" className="text-white" aria-label="Menu" disabled>
              <Menu className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>
    </nav>
  );
}
