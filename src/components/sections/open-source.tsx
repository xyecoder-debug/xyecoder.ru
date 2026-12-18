import {getTranslations} from 'next-intl/server';
import {ArrowUpRight} from 'lucide-react';
import {githubData} from '@/data/github';
import {publicRepoCount} from '@/lib/data';
import {formatShortDate} from '@/lib/format';
import {SectionHeading} from '@/components/ui/section-heading';

export async function OpenSource({locale}: {locale: string}) {
  const t = await getTranslations({locale, namespace: 'openSource'});
  const merged = githubData.mergedPRs;
  const repos = githubData.repos.filter((repo) => !repo.fork);
  const totalStars = repos.reduce((sum, repo) => sum + repo.stars, 0);
  const profileUrl = githubData.profileUrl;
  const prSearchUrl = `${profileUrl}?tab=pull-requests`;

  const figures = [
    {value: merged.total, label: t('mergedLabel')},
    {value: publicRepoCount, label: t('reposLabel')},
    {value: totalStars, label: t('starsLabel')},
  ];

  return (
    <section id="openSource" className="py-16 md:py-24">
      <div className="shell">
        <SectionHeading index="03" title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 font-mono text-lg font-semibold text-white transition-colors hover:text-brand-400"
            >
              <bdi>{githubData.username}</bdi>
              <ArrowUpRight className="h-4 w-4 text-white/40 transition-colors group-hover:text-brand-400" />
            </a>

            <p className="mt-5 max-w-md text-sm leading-relaxed text-white/55">{t('intro')}</p>

            <div className="mt-10 grid grid-cols-3 gap-4 border-y border-white/10 py-6">
              {figures.map((figure) => (
                <div key={figure.label}>
                  <p className="numeral text-4xl leading-none text-white md:text-5xl">
                    {String(figure.value).padStart(2, '0')}
                  </p>
                  <p className="mt-2 font-mono text-[9px] uppercase leading-relaxed tracking-[0.18em] text-white/35">
                    {figure.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-3">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">{t('recent')}</h3>
              <a
                href={prSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.18em] text-brand-400 transition-colors hover:text-brand-300"
              >
                {t('allPrs', {count: merged.total})}
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>

            {merged.recent.length > 0 ? (
              <ol className="divide-y divide-white/[0.06]">
                {merged.recent.map((pr) => (
                  <li key={pr.url}>
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-baseline justify-between gap-6 py-3.5"
                    >
                      <bdi className="flex-1 text-sm text-white/80 transition-colors group-hover:text-brand-400" dir="ltr">
                        {pr.title}
                      </bdi>
                      <time dateTime={pr.mergedAt} className="shrink-0 font-mono text-xs tabular-nums text-white/50">
                        {formatShortDate(pr.mergedAt, locale)}
                      </time>
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="py-10 font-mono text-xs leading-relaxed text-white/50">
                <p className="text-white/60">
                  <span className="text-brand-400">$</span> gh pr list --author {githubData.username}
                </p>
                <p className="mt-2">{t('empty')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
