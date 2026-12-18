'use client';

import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import {Users, FolderGit2, UserPlus} from 'lucide-react';
import {useCountUp} from '@/hooks/use-count-up';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {StatCard} from '@/components/ui/stat-card';

type Props = {
  publicRepos: number;
  followers: number;
  following: number;
  memberSince: string | null;
};

function Metric({icon, value, label}: {icon: React.ReactNode; value: number; label: string}) {
  const {count, ref} = useCountUp(value);
  return (
    <div ref={ref} className="flex items-center gap-3">
      <span className="text-brand-400/80">{icon}</span>
      <div>
        <p className="font-mono text-xl font-semibold text-white tabular-nums leading-none">{count}</p>
        <p className="mt-1 text-[11px] text-white/45">{label}</p>
      </div>
    </div>
  );
}

export function GitHubProfile({publicRepos, followers, following, memberSince}: Props) {
  const t = useTranslations('stats');
  const ref = useRef<HTMLDivElement>(null);

  return (
    <AnimatedReveal ref={ref} className="h-full">
      <StatCard className="justify-between">
        <span className="text-sm text-white/60">{t('profileLabel')}</span>

        <div className="my-4 flex flex-col gap-3">
          <Metric icon={<FolderGit2 className="h-4 w-4" />} value={publicRepos} label={t('reposMetric')} />
          <Metric icon={<Users className="h-4 w-4" />} value={followers} label={t('followersMetric')} />
          <Metric icon={<UserPlus className="h-4 w-4" />} value={following} label={t('followingMetric')} />
        </div>

        {memberSince && (
          <p className="text-xs text-white/45">
            {t('memberSince', {year: new Date(memberSince).getFullYear()})}
          </p>
        )}
      </StatCard>
    </AnimatedReveal>
  );
}
