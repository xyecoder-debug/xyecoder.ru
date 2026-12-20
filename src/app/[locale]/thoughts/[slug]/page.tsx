import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {setRequestLocale, getTranslations} from 'next-intl/server';
import {ArrowLeft, Clock, Lightbulb} from 'lucide-react';
import {siteConfig} from '@/config/site';
import {getThoughtBySlug, getAllThoughts, getRelatedThoughts, getThoughtsCount} from '@/lib/thoughts';
import {Badge} from '@/components/ui/badge';
import {Navbar} from '@/components/navbar';
import {Footer} from '@/components/sections/footer';
import {ThoughtContent} from '@/components/thought-content';
import {ThoughtProgress} from '@/components/thought-progress';
import {ThoughtToc} from '@/components/thought-toc';
import {ShareButtons} from '@/components/share-buttons';
import {RelatedThoughts} from '@/components/related-thoughts';
import {routing} from '@/i18n/routing';
import {Link} from '@/i18n/navigation';

type Props = {
  params: Promise<{locale: string; slug: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale, slug} = await params;
  const thought = await getThoughtBySlug(slug, locale);
  if (!thought) return {};

  const url = `${siteConfig.url}/${locale}/thoughts/${slug}/`;
  return {
    title: `${thought.title} — ${siteConfig.name}`,
    description: thought.description ?? thought.content.slice(0, 160).replace(/\n/g, ' '),
    openGraph: {
      title: thought.title,
      description: thought.description ?? undefined,
      type: 'article',
      publishedTime: thought.date,
      authors: [siteConfig.name],
      tags: thought.tags,
      url,
    },
    twitter: {
      card: 'summary_large_image',
      title: thought.title,
      description: thought.description ?? undefined,
    },
    alternates: {
      canonical: url,
    },
  };
}

// Thoughts are file-based and fully known at build time. Without this, an unknown
// slug is rendered on demand and notFound() produces an empty error shell instead
// of the 404 page.
export const dynamicParams = false;

export async function generateStaticParams() {
  const perLocale = await Promise.all(
    routing.locales.map(async (locale) => ({locale, thoughts: await getAllThoughts(locale)})),
  );
  return perLocale.flatMap(({locale, thoughts}) =>
    thoughts.map((t) => ({locale, slug: t.slug})),
  );
}

export default async function ThoughtPage({params}: Props) {
  const {locale, slug} = await params;
  setRequestLocale(locale);
  const thought = await getThoughtBySlug(slug, locale);
  if (!thought) notFound();

  const t = await getTranslations({locale, namespace: 'thoughts'});
  const url = `${siteConfig.url}/${locale}/thoughts/${slug}/`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: thought.title,
    description: thought.description,
    datePublished: thought.date,
    author: {
      '@type': 'Person',
      name: siteConfig.name,
      url: siteConfig.url,
    },
    publisher: {
      '@type': 'Person',
      name: siteConfig.name,
    },
    url,
    keywords: thought.tags.join(', '),
    wordCount: thought.wordCount,
    timeRequired: `PT${thought.readingTime}M`,
  };

  return (
    <main id="main-content" className="relative z-10 text-ink-1 min-h-screen noise overflow-x-clip">
      <ThoughtProgress />
      <Navbar thoughtsCount={getThoughtsCount(locale)} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd)}}
      />
      <article className="mx-auto w-full max-w-6xl px-5 sm:px-6 pt-24 sm:pt-28 pb-16 xl:grid xl:grid-cols-[minmax(0,1fr)_14rem] xl:gap-12 xl:items-start">
        <div className="min-w-0 max-w-[70ch]">
          {/* Mobile: back link */}
          <Link
            href="/thoughts"
            className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-ink-3 bg-surface-1 border border-hairline hover:text-ink-1 hover:border-hairline-strong transition-colors mb-6 rtl:flex-row-reverse"
          >
            <ArrowLeft className="w-3 h-3 rtl:rotate-180" aria-hidden="true" />
            {t('backToThoughts')}
          </Link>

          <header className="mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-3">{thought.title}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-3 mb-4">
              <time className="font-mono" dateTime={thought.date}>{thought.date}</time>
              <span className="text-ink-3" aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {t('readingTime', {minutes: thought.readingTime})}
              </span>
              <span className="text-ink-3" aria-hidden="true">·</span>
              <span className="font-mono">
                {thought.wordCount.toLocaleString()} {t('words')}
              </span>
            </div>
            {thought.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-5">
                {thought.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/thoughts?tag=${encodeURIComponent(tag)}`}
                  >
                    <Badge variant="sm" className="text-xs text-ink-3 border-hairline hover:text-ink-1 hover:border-hairline-strong transition-colors">
                      {tag}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
            <div className="border-b border-hairline pb-6">
              <ShareButtons url={url} title={thought.title} />
            </div>
          </header>

          {thought.tldr && (
            <aside className="mb-10 rounded-xl border border-brand-400/20 bg-brand-400/[0.04] p-4 sm:p-5">
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="w-4 h-4 text-brand-400" aria-hidden="true" />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-400">
                  {t('tldr')}
                </span>
              </div>
              <p className="text-sm text-ink-2 leading-relaxed">{thought.tldr}</p>
            </aside>
          )}

          <ThoughtToc
            entries={thought.toc}
            title={thought.title}
            backHref={`/${locale}/thoughts`}
            backLabel={t('backToThoughts')}
          />
          <ThoughtContent html={thought.html} coverImage={thought.image} coverAlt={thought.title} coverCaption={thought.imageCaption ?? undefined} />
          <RelatedThoughts thoughts={await getRelatedThoughts(slug, thought.tags, locale)} locale={locale} />
        </div>

        <ThoughtToc
          entries={thought.toc}
          title={thought.title}
          backHref={`/${locale}/thoughts`}
          backLabel={t('backToThoughts')}
          desktop
        />
      </article>
      <Footer />
    </main>
  );
}
