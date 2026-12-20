import {setRequestLocale} from 'next-intl/server';
import {siteConfig} from '@/config/site';
import {routing} from '@/i18n/routing';
import {Navbar} from '@/components/navbar';
import {Hero} from '@/components/sections/hero';
import {TechStack} from '@/components/sections/tech-stack';
import {About} from '@/components/sections/about';
import {Setup} from '@/components/sections/setup';
import {Projects} from '@/components/sections/projects';
import {OpenSource} from '@/components/sections/open-source';
import {Journey} from '@/components/sections/journey';
import {Stats} from '@/components/sections/stats';
import {TelegramFeed} from '@/components/sections/telegram-feed';
import {Footer} from '@/components/sections/footer';
import {getThoughtsCount} from '@/lib/thoughts';

type Props = {
  params: Promise<{locale: string}>;
};

export default async function HomePage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);

  // Static JSON-LD from trusted config, no user input
  const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: siteConfig.name,
    alternateName: siteConfig.alias,
    url: siteConfig.url,
    jobTitle: siteConfig.title,
    knowsAbout: [
      'C#',
      '.NET',
      'Cybersecurity',
      'Computer Networking',
      'Automation',
      'Windows Development',
    ],
    sameAs: Object.values(siteConfig.social),
  };

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: `${siteConfig.alias} · ${new URL(siteConfig.url).host}`,
    url: siteConfig.url,
    inLanguage: routing.locales,
  };

  return (
    <main id="main-content" className="relative z-10 text-white min-h-screen noise overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(personJsonLd)}}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(websiteJsonLd)}}
      />

      <div className="relative z-10">
        <Navbar thoughtsCount={getThoughtsCount(locale)} />
        <Hero />
        <TechStack />
        <About />
        <Setup />
        <Projects />
        <OpenSource locale={locale} />
        <Journey />
        <Stats />
        <TelegramFeed />
        <Footer />
      </div>
    </main>
  );
}
