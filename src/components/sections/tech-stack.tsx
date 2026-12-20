'use client';

import {useTranslations} from 'next-intl';
import {SiSharp, SiCplusplus, SiDotnet, SiGit, SiGithub, SiLinux, SiHtml5} from 'react-icons/si';
import {FaWindows} from 'react-icons/fa';
import {TbBrandPowershell} from 'react-icons/tb';
import {Network} from 'lucide-react';
import {techStack, type TechItem} from '@/config/tech-stack';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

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

function TechItemLabel({item}: {item: TechItem}) {
  const t = useTranslations('tech');
  const Icon = icons[item.icon];
  const content = (
    <>
      {Icon && (
        <Icon className="icon-micro h-3.5 w-3.5 shrink-0 opacity-70 transition-[transform,opacity] duration-300 group-hover:scale-110 group-hover:-rotate-6 group-hover:opacity-100 group-active:scale-90" />
      )}
      <span className="whitespace-nowrap">{t(item.key)}</span>
    </>
  );
  const className =
    'group inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2 transition-colors hover:text-signal';

  return item.url ? (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <span className={className}>{content}</span>
  );
}

function Row() {
  return (
    <div className="flex items-center gap-7 pr-7">
      {techStack.map((item) => (
        <span key={item.key} className="flex items-center gap-7">
          <TechItemLabel item={item} />
          <span aria-hidden className="h-px w-5 shrink-0 bg-hairline" />
        </span>
      ))}
    </div>
  );
}

export function TechStack() {
  const t = useTranslations('tech');

  return (
    <section className="relative border-y border-hairline py-5 md:py-6">
      <div className="shell flex flex-col gap-4 md:flex-row md:items-center md:gap-8">
        <AnimatedReveal variant="fade" className="flex shrink-0 items-center gap-3 md:w-56">
          <span aria-hidden className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="absolute inset-0 rounded-full bg-signal/50 animate-ping" />
            <span className="relative h-1.5 w-1.5 rounded-full bg-signal" />
          </span>
          <span className="kicker">{t('heading')}</span>
          <span className="h-px flex-1 bg-hairline md:hidden" />
        </AnimatedReveal>

        <AnimatedReveal
          delay={0.05}
          className="marquee relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
        >
          <div className="marquee-track items-center">
            <Row />
            <div className="marquee-dup" aria-hidden>
              <Row />
            </div>
          </div>
        </AnimatedReveal>
      </div>
    </section>
  );
}
