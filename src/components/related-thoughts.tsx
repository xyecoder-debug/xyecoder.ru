import {ArrowRight, Clock} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {Badge} from '@/components/ui/badge';
import type {ThoughtMeta} from '@/lib/thoughts';

export async function RelatedThoughts({thoughts, locale}: {thoughts: ThoughtMeta[]; locale: string}) {
  if (thoughts.length === 0) return null;

  const t = await getTranslations({locale, namespace: 'thoughts'});

  return (
    <section className="mt-14 pt-8 border-t border-hairline">
      <h2 className="mb-5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">
        {t('relatedThoughts')}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {thoughts.map((thought) => (
          <Link
            key={thought.slug}
            href={`/thoughts/${thought.slug}`}
            className="group flex flex-col p-4 rounded-lg border border-hairline bg-surface-1 hover:border-hairline-strong hover:bg-surface-2 transition-colors"
          >
            <h3 className="text-sm font-medium mb-2 text-ink-1 group-hover:text-signal transition-colors">
              {thought.title}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-3 text-xs text-ink-3">
              <time className="font-mono" dateTime={thought.date}>{thought.date}</time>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" aria-hidden="true" />
                {t('readingTime', {minutes: thought.readingTime})}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {thought.tags.slice(0, 3).map((tag) => (
                <Badge key={tag} variant="sm" className="text-xs border-hairline text-ink-3">
                  {tag}
                </Badge>
              ))}
            </div>
            <div className="mt-auto pt-3 flex items-center gap-1 text-xs text-signal opacity-0 group-hover:opacity-100 transition-opacity rtl:flex-row-reverse">
              <ArrowRight className="w-3 h-3 rtl:rotate-180" aria-hidden="true" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
