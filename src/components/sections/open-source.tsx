import type {ReactNode} from 'react';
import {getTranslations} from 'next-intl/server';
import {ArrowUpRight, GitPullRequest, Star, FolderGit2} from 'lucide-react';
import {githubData} from '@/data/github';
import {publicRepoCount} from '@/lib/data';
import {formatShortDate} from '@/lib/format';
import {SectionHeading} from '@/components/ui/section-heading';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

export async function OpenSource({locale}: {locale: string}) {
  const t = await getTranslations({locale, namespace: 'openSource'});
  const merged = githubData.mergedPRs;
  const repos = githubData.repos.filter((repo) => !repo.fork);
  const totalStars = repos.reduce((sum, repo) => sum + repo.stars, 0);
  const profileUrl = githubData.profileUrl;
  const prSearchUrl = `${profileUrl}?tab=pull-requests`;

  const strong = (chunks: ReactNode) => (
    <strong className="font-semibold text-white tabular-nums">{chunks}</strong>
  );

  return (
    <section id="openSource" className="py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <AnimatedReveal variant="left">
          <div className="grid gap-10 border-t border-white/[0.08] pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 font-mono text-xl font-semibold text-white transition-colors hover:text-brand-400"
              >
                <bdi>{githubData.username}</bdi>
                <ArrowUpRight className="h-4 w-4 text-white/50 transition-colors group-hover:text-brand-400" />
              </a>
            </div>

            <p className="mt-4 max-w-md text-base text-white/65 text-pretty">{t('intro')}</p>

            <div className="mt-8 grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-3">
                <FolderGit2 className="mb-2 h-4 w-4 text-brand-400/80" />
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">{publicRepoCount}</p>
                <p className="text-[11px] text-white/45">{t('reposLabel')}</p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-3">
                <Star className="mb-2 h-4 w-4 text-brand-400/80" />
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">{totalStars}</p>
                <p className="text-[11px] text-white/45">{t('starsLabel')}</p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-3">
                <GitPullRequest className="mb-2 h-4 w-4 text-brand-400/80" />
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">{merged.total}</p>
                <p className="text-[11px] text-white/45">{t('mergedLabel')}</p>
              </div>
            </div>

            <p className="mt-6 max-w-md text-lg leading-relaxed text-white/75 text-pretty">
              {t.rich('summary', {
                merged: merged.total,
                repos: publicRepoCount,
                b: strong,
              })}
            </p>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-medium text-white/55">{t('recent')}</h3>
            {merged.recent.length > 0 ? (
              <ol className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                {merged.recent.map((pr) => (
                  <li key={pr.url}>
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-baseline justify-between gap-6 py-3"
                    >
                      <bdi className="flex-1 text-sm text-white/80 transition-colors group-hover:text-brand-400" dir="ltr">
                        {pr.title}
                      </bdi>
                      <time dateTime={pr.mergedAt} className="shrink-0 font-mono text-xs text-white/50 tabular-nums">
                        {formatShortDate(pr.mergedAt, locale)}
                      </time>
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-white/10 p-6 text-center">
                <GitPullRequest className="h-5 w-5 text-white/25" />
                <p className="text-sm text-white/50">{t('empty')}</p>
              </div>
            )}

            <a
              href={prSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1 text-sm text-brand-400 transition-colors hover:text-brand-300"
            >
              {t('allPrs', {count: merged.total})}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
        </AnimatedReveal>
      </div>
    </section>
  );
}
