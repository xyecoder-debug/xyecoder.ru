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
    <section id="stats" className="py-16 md:py-24">
      <div className="shell">
        <SectionHeading index="05" title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid grid-cols-1 gap-px border border-white/10 bg-white/10 md:grid-cols-6">
          <div className="md:col-span-6">
            <GitHubHeatmap
              contributions={contributions.weeks}
              totalContributions={contributions.totalLastYear}
              busiestDay={contributions.busiestDay}
              memberSince={user.createdAt ?? ''}
            />
          </div>

          <div className="md:col-span-2">
            <GitHubProfile publicRepos={publicRepoCount} followers={user.followers} following={user.following} />
          </div>

          <div className="md:col-span-2">
            <GitHubStreak streak={contributions.currentStreak} contributions={contributions.weeks} />
          </div>

          <div className="md:col-span-2">
            <WeekdayActivity days={contributions.days} />
          </div>

          <div className="md:col-span-4">
            <ContributionChart days={contributions.days} />
          </div>

          <div className="md:col-span-2">
            <GitHubLanguages languages={languages} />
          </div>
        </div>
      </div>
    </section>
  );
}
