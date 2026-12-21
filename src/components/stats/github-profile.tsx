'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {Users, FolderGit2, UserPlus} from 'lucide-react';
import {useCountUp} from '@/hooks/use-count-up';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';
import {SlotNumber} from '@/components/ui/slot-number';

type Props = {
  publicRepos: number;
  followers: number;
  following: number;
};

function Metric({icon, value, label}: {icon: React.ReactNode; value: number; label: string}) {
  const {count, ref} = useCountUp(value);
  return (
    <div ref={ref} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
      <span className="text-brand-400/80">{icon}</span>
      <div>
        <p className="numeral text-xl font-semibold leading-none text-white">
          <SlotNumber value={String(count)} label={label} />
        </p>
        <p className="mt-1 font-mono text-[11px] tracking-[0.04em] text-white/45">{label}</p>
      </div>
    </div>
  );
}

export function GitHubProfile({publicRepos, followers, following}: Props) {
  const t = useTranslations('stats');
  const ref = useRef<HTMLDivElement>(null);

  return (
    <AnimatedReveal ref={ref} className="h-full">
      <StatCard compact className="justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">{t('profileLabel')}</span>

        <div className="mt-3 flex flex-col divide-y divide-white/[0.06]">
          <Metric icon={<FolderGit2 className="h-4 w-4" />} value={publicRepos} label={t('reposMetric')} />
          <Metric icon={<Users className="h-4 w-4" />} value={followers} label={t('followersMetric')} />
          <Metric icon={<UserPlus className="h-4 w-4" />} value={following} label={t('followingMetric')} />
        </div>

      </StatCard>
    </AnimatedReveal>
  );
}
