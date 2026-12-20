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
import {Oscilloscope} from '@/components/fx';

export function Stats() {
  const t = useTranslations('stats');
  const {user, contributions, languages} = githubData;
  const lastDay = contributions.days[contributions.days.length - 1];

  return (
    <section id="stats" className="relative isolate py-14 md:py-20">
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
        <Oscilloscope />
      </div>

      <div className="shell relative z-10">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-6 md:gap-4">
          <div className="md:col-span-6">
            <GitHubHeatmap
              contributions={contributions.weeks}
              totalContributions={contributions.totalLastYear}
              busiestDay={contributions.busiestDay}
              memberSince={user.createdAt ?? ''}
              dataEnd={lastDay?.date}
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
