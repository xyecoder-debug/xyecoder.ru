'use client';

import {useTranslations} from 'next-intl';
import {SiSharp, SiCplusplus, SiDotnet, SiGit, SiGithub, SiLinux, SiHtml5} from 'react-icons/si';
import {FaWindows} from 'react-icons/fa';
import {TbBrandPowershell} from 'react-icons/tb';
import {Network} from 'lucide-react';
import {techStack, type TechItem} from '@/config/tech-stack';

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
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      <span className="whitespace-nowrap">{t(item.key)}</span>
    </>
  );
  const className =
    'group inline-flex items-center gap-2 font-mono text-xs text-white/45 transition-colors hover:text-brand-400';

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
          <span aria-hidden className="h-1 w-1 shrink-0 bg-brand-400/40" />
        </span>
      ))}
    </div>
  );
}

export function TechStack() {
  const t = useTranslations('tech');

  return (
    <section className="border-y border-white/10 py-5">
      <div className="shell flex flex-col gap-4 md:flex-row md:items-center">
        <div className="flex shrink-0 items-center gap-3 md:w-52">
          <span className="kicker">{t('heading')}</span>
          <span className="h-px flex-1 bg-white/10 md:hidden" />
        </div>

        <div className="marquee relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
          <div className="marquee-track items-center">
            <Row />
            <div className="marquee-dup" aria-hidden>
              <Row />
            </div>
          </div>
        </div>

        <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-white/25 md:block">
          {String(techStack.length).padStart(2, '0')} items
        </span>
      </div>
    </section>
  );
}
