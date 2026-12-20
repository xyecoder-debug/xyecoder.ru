'use client';

import {useLocale, useTranslations} from 'next-intl';
import {ArrowUpRight, Send} from 'lucide-react';
import {telegramData} from '@/data/telegram';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

const MONTHS: Record<string, string[]> = {
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

// Deterministic on purpose: Intl month names differ between Node and the
// browser, and this component is hydrated, so a shared table avoids a mismatch.
function postDate(iso: string | null, locale: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const months = MONTHS[locale] ?? MONTHS.en;
  const month = months[date.getUTCMonth()];
  return locale === 'ru'
    ? `${date.getUTCDate()} ${month} ${date.getUTCFullYear()}`
    : `${month} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

export function TelegramFeed() {
  const t = useTranslations('telegram');
  const locale = useLocale();
  const posts = telegramData.posts;

  return (
    <section id="telegram" className="relative py-10 md:py-14">
      <div className="shell">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-signal" />
            <h2 className="kicker">{t('heading')}</h2>
            <span className="truncate font-mono text-[10px] tracking-[0.04em] text-ink-3">
              @{telegramData.channel}
            </span>
          </div>
          <a
            href={telegramData.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-full border border-hairline px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-2 transition-[border-color,color,transform] duration-300 hover:border-signal/40 hover:text-signal active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
          >
            <Send className="icon-micro h-3 w-3" aria-hidden />
            {t('open')}
            <ArrowUpRight className="h-3 w-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
          </a>
        </div>

        {posts.length === 0 ? (
          <AnimatedReveal variant="fade" className="rounded-xl border border-hairline bg-surface-1 px-5 py-6">
            <p className="text-sm leading-relaxed text-ink-2">{t('empty')}</p>
            <a
              href={telegramData.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-signal transition-colors hover:text-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
            >
              t.me/{telegramData.channel}
              <ArrowUpRight className="h-3 w-3" aria-hidden />
            </a>
          </AnimatedReveal>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, index) => (
              <AnimatedReveal key={post.id} index={index} className="h-full">
                <article className="telegram-card flex h-full flex-col rounded-xl border border-hairline bg-surface-1 p-4 hover:border-signal/30 hover:bg-signal-soft/40">
                  <div className="flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">
                    <time dateTime={post.date ?? undefined}>{postDate(post.date, locale)}</time>
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('openPost')}
                      className="inline-flex items-center gap-1 text-ink-3 transition-colors hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
                    >
                      <span aria-hidden>#{post.id}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden />
                    </a>
                  </div>

                  {post.images[0] && (
                    <div className="mt-3 overflow-hidden rounded-md border border-hairline">
                      <img
                        src={post.images[0]}
                        alt=""
                        width={720}
                        height={450}
                        loading="lazy"
                        decoding="async"
                        className="telegram-photo aspect-[16/10] w-full object-cover"
                      />
                    </div>
                  )}

                  {post.text && (
                    <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-ink-2">
                      {post.text}
                    </p>
                  )}
                </article>
              </AnimatedReveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
