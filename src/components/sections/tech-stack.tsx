'use client';

import {useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {SiSharp, SiCplusplus, SiDotnet, SiGit, SiGithub, SiLinux, SiHtml5} from 'react-icons/si';
import {FaWindows} from 'react-icons/fa';
import {TbBrandPowershell} from 'react-icons/tb';
import {Network} from 'lucide-react';
import {techStack, type TechItem} from '@/config/tech-stack';
import {cn} from '@/lib/utils';

const SLOTS = 8;
const SWAP_INTERVAL = 2200;

const icons: Record<string, React.ComponentType<{className?: string}>> = {
  csharp: SiSharp,
  cpp: SiCplusplus,
  dotnet: SiDotnet,
  windows: FaWindows,
  linux: SiLinux,
  git: SiGit,
  github: SiGithub,
  powershell: TbBrandPowershell,
  networking: Network,
  web: SiHtml5,
};

function visibleSlots() {
  if (window.matchMedia('(min-width: 1024px)').matches) return SLOTS;
  if (window.matchMedia('(min-width: 640px)').matches) return 6;
  return 4;
}

function TechLabel({item}: {item: TechItem}) {
  const t = useTranslations('tech');
  const Icon = icons[item.icon];
  const content = (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      <span>{t(item.key)}</span>
    </>
  );
  const className =
    'inline-flex items-center gap-2 font-mono text-sm text-white/55 transition-colors duration-300 group-hover:text-brand-400';

  return (
    <motion.div
      className="group absolute inset-0 flex items-center justify-center"
      initial={{opacity: 0, y: 8, filter: 'blur(4px)'}}
      animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
      exit={{opacity: 0, y: -8, filter: 'blur(4px)'}}
      transition={{duration: 0.6, ease: [0.22, 1, 0.36, 1]}}
    >
      {item.url ? (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={className}>
          {content}
        </a>
      ) : (
        <span className={className}>{content}</span>
      )}
    </motion.div>
  );
}

export function TechStack() {
  const t = useTranslations('tech');
  const reducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(() => techStack.slice(0, SLOTS));
  const paused = useRef(false);
  const lastSlot = useRef(-1);

  useEffect(() => {
    if (reducedMotion || techStack.length <= SLOTS) return;
    const section = sectionRef.current;
    if (!section) return;

    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(section);

    const timer = window.setInterval(() => {
      if (!visible || paused.current || document.hidden) return;
      setShown((current) => {
        const slots = Math.min(visibleSlots(), current.length);
        let slot = Math.floor(Math.random() * slots);
        if (slot === lastSlot.current) slot = (slot + 1) % slots;
        lastSlot.current = slot;
        const pool = techStack.filter((item) => !current.includes(item));
        const next = [...current];
        next[slot] = pool[Math.floor(Math.random() * pool.length)];
        return next;
      });
    }, SWAP_INTERVAL);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      className="py-16 border-y border-white/5"
      onPointerEnter={() => (paused.current = true)}
      onPointerLeave={() => (paused.current = false)}
    >
      <div className="mb-8 text-center">
        <h2 className="text-sm text-white/60 uppercase tracking-widest">
          {t('heading')}
        </h2>
        <p className="mt-1.5 font-mono text-[11px] text-white/35">{t('subtitle')}</p>
      </div>
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-x-6 gap-y-8 px-4 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((item, slot) => (
          <div
            key={slot}
            className={cn('relative h-10', slot >= 6 ? 'hidden sm:block' : slot >= 4 && 'hidden lg:block')}
          >
            <AnimatePresence initial={false}>
              <TechLabel key={item.key} item={item} />
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  );
}
