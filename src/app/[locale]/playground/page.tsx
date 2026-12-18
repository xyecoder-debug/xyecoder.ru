import type {Metadata} from 'next';
import {setRequestLocale, getTranslations} from 'next-intl/server';
import {ArrowLeft} from 'lucide-react';
import {routing} from '@/i18n/routing';
import {siteConfig} from '@/config/site';
import {getThoughtsCount} from '@/lib/thoughts';
import {Link} from '@/i18n/navigation';
import {Navbar} from '@/components/navbar';
import {Footer} from '@/components/sections/footer';
import {Experiments} from '@/components/playground/experiments';

type Props = {
  params: Promise<{locale: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'playground'});
  const url = `${siteConfig.url}/${locale}/playground/`;
  const title = `${t('heading')} — ${siteConfig.name}`;

  return {
    title,
    description: t('lead'),
    openGraph: {title, description: t('lead'), type: 'website', url},
    twitter: {card: 'summary_large_image', title, description: t('lead')},
    alternates: {canonical: url},
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export default async function PlaygroundPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: 'playground'});

  return (
    <main className="min-h-screen overflow-x-hidden bg-black text-white noise dot-grid">
      <Navbar thoughtsCount={getThoughtsCount(locale)} />

      <div className="shell pb-20 pt-24 md:pt-28">
        <div className="flex items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.2em] text-white/30">
          <span>06 / playground</span>
          <Link href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-400">
            <ArrowLeft className="h-3 w-3" />
            {t('back')}
          </Link>
        </div>

        <h1 className="display mt-5 text-[clamp(2.6rem,7vw,5.2rem)]">{t('heading')}</h1>
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/50">{t('lead')}</p>

        <div className="mt-14">
          <Experiments />
        </div>
      </div>

      <Footer />
    </main>
  );
}
