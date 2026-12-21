import type {ReactNode} from 'react';
import type {Metadata} from 'next';
import {setRequestLocale, getTranslations} from 'next-intl/server';
import {hasLocale} from 'next-intl';
import {notFound} from 'next/navigation';
import {routing} from '@/i18n/routing';
import {NextIntlClientProvider} from 'next-intl';
import {getMessages} from 'next-intl/server';
import {NuqsAdapter} from 'nuqs/adapters/next/app';
import {ContextMenu} from '@/components/context-menu';
import {EasterEggSettings} from '@/components/easter-egg-settings';
import {EasterEggHost} from '@/components/easter-eggs/host';
import {PawTrail} from '@/components/easter-eggs/paw-trail';
import {SparkBurst} from '@/components/easter-eggs/spark-burst';
import {SiteEffects} from '@/components/site-effects';
import {ConsoleGreeting} from '@/components/console-greeting';
import {SpotlightTracker} from '@/components/spotlight-tracker';
import {PageTransition} from '@/components/page-transition';
import {CommandPalette} from '@/components/command-palette';
import {MotionSync} from '@/components/motion-sync';
import {GlobalBackground} from '@/components/fx';
import {MOTION_INIT_SCRIPT} from '@/lib/motion';
import NextTopLoader from 'nextjs-toploader';
import {siteConfig} from '@/config/site';
import '@/app/globals.css';

const SITE_URL = siteConfig.url;

const OG_LOCALE_MAP: Record<string, string> = {
  ru: 'ru_RU',
  en: 'en_US',
};

type Props = {
  children: ReactNode;
  params: Promise<{locale: string}>;
};

function getCanonicalUrl(locale: string) {
  return `${SITE_URL}/${locale}/`;
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'meta'});

  const title = t('title');
  const description = t('description');
  const canonicalUrl = getCanonicalUrl(locale);

  const languages: Record<string, string> = {};
  for (const l of routing.locales) {
    languages[l] = getCanonicalUrl(l);
  }
  languages['x-default'] = SITE_URL;

  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    manifest: '/site.webmanifest',
    icons: {
      icon: [
        {url: '/favicon.svg', type: 'image/svg+xml'},
        {url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32'},
        {url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16'},
      ],
      apple: [{url: '/apple-touch-icon.png', sizes: '180x180'}],
    },
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: `${siteConfig.alias} · ${new URL(SITE_URL).host}`,
      type: 'website',
      locale: OG_LOCALE_MAP[locale] ?? 'ru_RU',
      images: [{url: '/og-image.png', width: 1200, height: 630, alt: siteConfig.alias}],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/og-image.png'],
    },
    robots: {
      index: true,
      follow: true,
    },
    other: {
      'theme-color': '#000000',
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export default async function LocaleLayout({children, params}: Props) {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const t = await getTranslations({locale, namespace: 'meta'});

  return (
    <html lang={locale} dir="ltr" className="dark" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;localStorage.removeItem('xyecoder-crt');if(localStorage.getItem('xyecoder-theme')==='light')d.dataset.theme='light';}catch(e){}})();`,
          }}
        />
        <script dangerouslySetInnerHTML={{__html: MOTION_INIT_SCRIPT}} />
        <script
          dangerouslySetInnerHTML={{__html: `console.log("%c xyecoder.ru %c\\n\\nДизайн и структура вдохновлены открытым портфолио stosiu.dev (Stosiu/nextjs-developer-portfolio).\\nИсходная лицензия: MIT.\\n\\nСобрано на Next.js, Tailwind CSS и Framer Motion.\\n\\n%cv${process.env.NEXT_PUBLIC_COMMIT_SHA}", "color:#10B981;font-size:20px;font-weight:bold", "color:#a1a1aa;font-size:12px", "color:#555;font-size:10px")`}}
        />
        <GlobalBackground />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[99999] focus:rounded-full focus:border focus:border-hairline-strong focus:bg-signal focus:px-5 focus:py-2.5 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.14em] focus:text-black"
        >
          {t('skipToContent')}
        </a>
        <NextTopLoader color="#10B981" height={2} showSpinner={false} shadow={false} />
        <NuqsAdapter>
          <NextIntlClientProvider messages={messages}>
            <MotionSync />
            <PageTransition>{children}</PageTransition>
            <ContextMenu />
            <EasterEggSettings />
            <CommandPalette />
            <SpotlightTracker />
            <SiteEffects />
            <PawTrail />
            <SparkBurst />
            <ConsoleGreeting />
            <EasterEggHost />
          </NextIntlClientProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
