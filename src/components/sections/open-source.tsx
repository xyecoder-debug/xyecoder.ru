import {getTranslations} from 'next-intl/server';
import {ArrowUpRight} from 'lucide-react';
import {githubData} from '@/data/github';
import {publicRepoCount} from '@/lib/data';
import {formatShortDate} from '@/lib/format';
import {SectionHeading} from '@/components/ui/section-heading';
import {SlotNumber} from '@/components/ui/slot-number';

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
    <section id="openSource" className="relative py-16 md:py-24">
      <div className="shell">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <div className="grid gap-12 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-baseline gap-2 font-mono text-xl font-medium tracking-[-0.02em] text-ink-1 transition-colors hover:text-signal"
            >
              <bdi>{githubData.username}</bdi>
              <ArrowUpRight className="h-4 w-4 text-ink-3 transition-colors group-hover:text-signal" />
            </a>

            <p className="mt-5 max-w-md text-sm leading-relaxed text-ink-2">{t('intro')}</p>

            <div className="mt-8 grid grid-cols-3 border-y border-hairline">
              {figures.map((figure, i) => (
                <div key={figure.label} className={i > 0 ? 'border-s border-hairline py-4 ps-4' : 'py-4'}>
                  <p className="numeral text-3xl leading-none text-ink-1 md:text-4xl">
                    <SlotNumber value={String(figure.value).padStart(2, '0')} label={figure.label} />
                  </p>
                  <p className="mt-1.5 font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-ink-3">
                    {figure.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="panel corner-ticks flex h-full flex-col p-4 md:p-5">
              <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-2">
                <h3 className="kicker">{t('recent')}</h3>
                <a
                  href={prSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-brand-400 transition-colors hover:text-brand-300"
                >
                  {t('allPrs', {count: merged.total})}
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>

              {merged.recent.length > 0 ? (
                <ol className="flex flex-col divide-y divide-hairline">
                  {merged.recent.map((pr, i) => (
                    <li key={pr.url}>
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group -mx-2 grid grid-cols-[1.75rem_1fr_auto] items-center gap-3 rounded-lg px-2 py-2.5 transition-colors duration-200 hover:bg-white/[0.03] md:gap-4"
                      >
                        <span className="font-mono text-[10px] tabular-nums text-ink-3 transition-colors group-hover:text-signal">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <bdi
                          className="text-sm leading-relaxed text-ink-2 transition-colors group-hover:text-ink-1"
                          dir="ltr"
                        >
                          {pr.title}
                        </bdi>
                        <time
                          dateTime={pr.mergedAt}
                          className="shrink-0 font-mono text-[10px] tabular-nums tracking-[0.04em] text-ink-3"
                        >
                          {formatShortDate(pr.mergedAt, locale)}
                        </time>
                      </a>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="flex flex-1 flex-col justify-center py-8 font-mono text-xs leading-relaxed text-ink-2">
                  <p className="text-ink-2">
                    <span className="text-signal">$</span> gh pr list --author {githubData.username}
                  </p>
                  <p className="mt-2">{t('empty')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
