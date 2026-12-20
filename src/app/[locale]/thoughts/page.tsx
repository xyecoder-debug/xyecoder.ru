import type {Metadata} from 'next';
import {Suspense} from 'react';
import {setRequestLocale, getTranslations} from 'next-intl/server';
import {routing} from '@/i18n/routing';
import {siteConfig} from '@/config/site';
import {getAllThoughts, getThoughtsCount} from '@/lib/thoughts';
import {Navbar} from '@/components/navbar';
import {Footer} from '@/components/sections/footer';
import {ThoughtsList} from '@/components/thoughts-list';
import {ThoughtsListFallback} from '@/components/thoughts-list-fallback';

type Props = {
  params: Promise<{locale: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'thoughts'});
  const url = `${siteConfig.url}/${locale}/thoughts/`;

  return {
    title: `${t('title')} — ${siteConfig.name}`,
    description: t('metaDescription'),
    openGraph: {
      title: `${t('title')} — ${siteConfig.name}`,
      description: t('metaDescription'),
      type: 'website',
      url,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${t('title')} — ${siteConfig.name}`,
      description: t('metaDescription'),
    },
    alternates: {
      canonical: url,
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export default async function ThoughtsPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: 'thoughts'});
  const thoughts = await getAllThoughts(locale);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: t('title'),
    description: t('metaDescription'),
    url: `${siteConfig.url}/${locale}/thoughts/`,
    author: {'@type': 'Person', name: siteConfig.name, url: siteConfig.url},
    hasPart: thoughts.map((thought) => ({
      '@type': 'Article',
      headline: thought.title,
      datePublished: thought.date,
      url: `${siteConfig.url}/${locale}/thoughts/${thought.slug}/`,
    })),
  };

  return (
    <main id="main-content" className="relative z-10 text-ink-1 min-h-screen noise overflow-x-hidden">
      <Navbar thoughtsCount={getThoughtsCount(locale)} />
      {/* JSON-LD is server-rendered from trusted data — no user input */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd)}} />
      <div className="mx-auto w-full max-w-3xl px-5 sm:px-6 pt-24 sm:pt-28 pb-16">
        <header className="mb-8 sm:mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">{t('title')}</h1>
          <p className="max-w-prose text-sm leading-relaxed text-ink-2">{t('metaDescription')}</p>
        </header>
        <Suspense fallback={<ThoughtsListFallback thoughts={thoughts} />}>
          <ThoughtsList thoughts={thoughts} />
        </Suspense>
      </div>
      <Footer />
    </main>
  );
}
