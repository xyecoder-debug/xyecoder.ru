import {getTranslations} from 'next-intl/server';
import {ArrowRight, Send} from 'lucide-react';
import {telegramData} from '@/data/telegram';
import {normalizeFeedData} from '@/lib/feed';
import {AnimatedReveal} from '@/components/ui/animated-reveal';
import {Link} from '@/i18n/navigation';
import {StripAvatar} from '@/components/feed/strip-avatar';

// Compact home link to the full feed page. The complete Telegram block lives
// at /feed now, so the home page only gets a quiet strip. Kept as a server
// component so the whole feed JSON never ships to the home page bundle.
export async function TelegramFeed() {
  const t = await getTranslations('telegram');
  const channel = normalizeFeedData(telegramData as unknown);
  const count = channel.posts.length;

  return (
    <section id="telegram" className="relative py-8 md:py-10">
      <div className="shell">
        <AnimatedReveal variant="fade" margin="0px 0px 80px 0px">
          <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface-1 px-4 py-3.5 transition-colors hover:border-hairline-strong sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <StripAvatar src={channel.avatar} />
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-3">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-signal" />
                  {t('heading')}
                </p>
                <p className="mt-0.5 truncate text-sm text-ink-2">
                  @{channel.channel} · {t('postsCount', {count})}
                  <span className="hidden text-ink-3 sm:inline"> · {t('stripHint')}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/feed"
                className="group inline-flex items-center gap-1.5 rounded-full border border-hairline px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-2 transition-[border-color,color,transform] duration-300 hover:border-signal/40 hover:text-signal active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
              >
                {t('openFeed')}
                <ArrowRight
                  className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
              <a
                href={channel.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('open')}
                title={t('open')}
                className="flex h-7 w-7 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface-2 hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40"
              >
                <Send className="h-3.5 w-3.5" aria-hidden />
              </a>
            </div>
          </div>
        </AnimatedReveal>
      </div>
    </section>
  );
}
