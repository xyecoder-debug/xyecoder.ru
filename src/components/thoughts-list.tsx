'use client';

import {useMemo, useEffect} from 'react';
import Image from 'next/image';
import {useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import {motion, AnimatePresence} from 'framer-motion';
import {useQueryState, parseAsArrayOf, parseAsString, parseAsInteger} from 'nuqs';
import {Search, X, Clock, ChevronLeft, ChevronRight} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import type {ThoughtMeta} from '@/lib/thoughts';
import {useMotion} from '@/hooks/use-motion';

const PAGE_SIZE = 12;
const MotionLink = motion.create(Link);

type Props = {
  thoughts: ThoughtMeta[];
};

export function ThoughtsList({thoughts}: Props) {
  const t = useTranslations('thoughts');
  const {durationScale} = useMotion();
  const [query, setQuery] = useQueryState('q', parseAsString.withDefault(''));
  const [activeTags, setActiveTags] = useQueryState('tag', parseAsArrayOf(parseAsString, ',').withDefault([]));
  const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(1));

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const thought of thoughts) {
      for (const tag of thought.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return counts;
  }, [thoughts]);

  const allTags = useMemo(() => {
    return Array.from(tagCounts.keys()).sort();
  }, [tagCounts]);

  useEffect(() => {
    setPage(null);
  }, [query, activeTags, setPage]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return thoughts.filter((thought) => {
      const matchesQuery =
        !q ||
        thought.title.toLowerCase().includes(q) ||
        thought.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        thought.content.toLowerCase().includes(q);

      const matchesTags = activeTags.every((tag) =>
        thought.tags.includes(tag)
      );

      return matchesQuery && matchesTags;
    });
  }, [thoughts, query, activeTags]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleTag(tag: string) {
    setActiveTags((prev) => {
      const next = prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag];
      return next.length === 0 ? null : next;
    });
  }

  return (
    <div>
      {/* Search */}
      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value || null)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchLabel')}
          className="w-full pl-10 pr-10 py-2.5 bg-surface-1 border border-hairline rounded-lg text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:border-signal/50 transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery(null)}
            aria-label={t('clearSearch')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-1 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Tags */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-6">
          {allTags.map((tag) => {
            const isActive = activeTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                aria-pressed={isActive}
                className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                  isActive
                    ? 'bg-signal-soft border-signal/40 text-signal'
                    : 'bg-surface-1 border-hairline text-ink-3 hover:text-ink-1 hover:border-hairline-strong'
                }`}
              >
                {tag} <span className="opacity-50">{tagCounts.get(tag)}</span>
              </button>
            );
          })}
          {activeTags.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTags(null)}
              className="px-2.5 py-1 text-xs rounded-full text-ink-3 hover:text-ink-1 transition-colors"
            >
              {t('allTags')}
            </button>
          )}
        </div>
      )}

      {/* Results */}
      {filtered.length === 0 ? (
        <p className="text-ink-3 text-sm py-16 text-center">{t('noResults')}</p>
      ) : (
        <>
        <AnimatePresence mode="popLayout">
        <div className="grid gap-3">
          {paginated.map((thought, i) => (
            <MotionLink
              key={thought.slug}
              href={`/thoughts/${thought.slug}`}
              layout
              initial={{opacity: 0, y: 20}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -10}}
              transition={{delay: i * 0.05 * durationScale, duration: 0.2 * durationScale}}
              className="group block p-4 sm:p-5 rounded-xl border border-hairline bg-surface-1 hover:bg-surface-2 hover:border-hairline-strong transition-colors cursor-pointer overflow-hidden"
            >
              <div className="flex gap-4 sm:gap-5">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-ink-1 group-hover:text-signal transition-colors mb-1">
                    {thought.title}
                  </h2>
                  {thought.description && (
                    <p className="text-sm text-ink-2 mb-2 line-clamp-2">{thought.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3 font-mono">
                    <time dateTime={thought.date}>{thought.date}</time>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {t('readingTime', {minutes: thought.readingTime})}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{thought.wordCount.toLocaleString()} {t('words')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {thought.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          toggleTag(tag);
                        }}
                      >
                        <Badge
                          variant="sm"
                          className={`text-xs transition-colors ${
                            activeTags.includes(tag)
                              ? 'bg-signal-soft border-signal/40 text-signal'
                              : 'border-hairline text-ink-3 hover:text-ink-1 hover:border-hairline-strong'
                          }`}
                        >
                          {tag}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
                {thought.image && (
                  <div className="shrink-0 w-28 sm:w-36 rounded-lg overflow-hidden border border-hairline self-center">
                    <Image
                      src={thought.image.src}
                      alt={thought.title}
                      width={thought.image.width}
                      height={thought.image.height}
                      placeholder="blur"
                      blurDataURL={thought.image.blurDataURL}
                      className="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                )}
              </div>
            </MotionLink>
          ))}
        </div>
        </AnimatePresence>

        {totalPages > 1 && (
          <nav aria-label={t('pagination')} className="flex items-center justify-center gap-2 mt-10">
            <button
              type="button"
              onClick={() => setPage(page <= 2 ? null : page - 1)}
              disabled={page === 1}
              aria-label={t('previousPage')}
              className="p-2 rounded-lg border border-hairline bg-surface-1 text-ink-3 hover:text-ink-1 hover:border-hairline-strong transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            {Array.from({length: totalPages}, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p === 1 ? null : p)}
                aria-label={t('pageNumber', {page: p})}
                aria-current={p === page ? 'page' : undefined}
                className={`w-8 h-8 rounded-lg text-sm font-mono transition-colors ${
                  p === page
                    ? 'bg-signal-soft border border-signal/40 text-signal'
                    : 'border border-hairline bg-surface-1 text-ink-3 hover:text-ink-1 hover:border-hairline-strong'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              aria-label={t('nextPage')}
              className="p-2 rounded-lg border border-hairline bg-surface-1 text-ink-3 hover:text-ink-1 hover:border-hairline-strong transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        )}
        </>
      )}
    </div>
  );
}
