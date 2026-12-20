import {setRequestLocale} from 'next-intl/server';
import {siteConfig} from '@/config/site';
import {routing} from '@/i18n/routing';
import {Navbar} from '@/components/navbar';
import {DotNetwork} from '@/components/fx';
import {Hero} from '@/components/sections/hero';
import {TechStack} from '@/components/sections/tech-stack';
import {About} from '@/components/sections/about';
import {Projects} from '@/components/sections/projects';
import {OpenSource} from '@/components/sections/open-source';
import {Journey} from '@/components/sections/journey';
import {Stats} from '@/components/sections/stats';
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
    <main id="main-content" className="bg-black text-white min-h-screen noise overflow-x-hidden">
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <DotNetwork />
      </div>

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
        <Projects />
        <OpenSource locale={locale} />
        <Journey />
        <Stats />
        <Footer />
      </div>
    </main>
  );
}
