'use client';

import {useTranslations} from 'next-intl';
import {githubData} from '@/data/github';
import {publicRepoCount} from '@/lib/data';
import {GitHubHeatmap} from '@/components/stats/github-heatmap';
import {GitHubStreak} from '@/components/stats/github-streak';
import {GitHubLanguages} from '@/components/stats/github-languages';
import {GitHubProfile} from '@/components/stats/github-profile';
import {ContributionChart} from '@/components/stats/contribution-chart';
import {WeekdayActivity} from '@/components/stats/weekday-activity';
import {SectionHeading} from '@/components/ui/section-heading';

export function Stats() {
  const t = useTranslations('stats');
  const {user, contributions, languages} = githubData;

  return (
    <section id="stats" className="relative py-24 px-6 md:px-10">
      <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] via-brand-500/[0.02] to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(var(--accent-rgb),0.04),transparent_60%)]" />
      <div className="relative max-w-5xl mx-auto">
        <div className="glow-divider mb-16" />
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-3">
            <GitHubHeatmap
              contributions={contributions.weeks}
              totalContributions={contributions.totalLastYear}
              busiestDay={contributions.busiestDay}
              memberSince={user.createdAt ?? ''}
            />
          </div>

          <GitHubProfile
            publicRepos={publicRepoCount}
            followers={user.followers}
            following={user.following}
          />

          <GitHubStreak streak={contributions.currentStreak} contributions={contributions.weeks} />

          <WeekdayActivity days={contributions.days} />

          <div className="md:col-span-2">
            <ContributionChart days={contributions.days} total={contributions.totalLastYear} />
          </div>

          <GitHubLanguages languages={languages} />
        </div>

        <div className="glow-divider mt-16" />
      </div>
    </section>
  );
}
