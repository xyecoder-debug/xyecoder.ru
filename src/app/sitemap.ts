import type {MetadataRoute} from 'next';
import {siteConfig} from '@/config/site';
import {routing} from '@/i18n/routing';
import {getAllThoughts} from '@/lib/thoughts';

export const dynamic = 'force-static';

const SITE_URL = siteConfig.url;

function alternateLanguages(path = '') {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[locale] = `${SITE_URL}/${locale}${path}/`;
  }
  return languages;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const defaultLocale = routing.defaultLocale;
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/${defaultLocale}/`,
      lastModified: new Date(),
      alternates: {languages: alternateLanguages()},
    },
  ];

  const thoughts = await getAllThoughts(defaultLocale);

  entries.push({
    url: `${SITE_URL}/${defaultLocale}/feed/`,
    lastModified: new Date(),
    alternates: {languages: alternateLanguages('/feed')},
  });

  entries.push({
    url: `${SITE_URL}/${defaultLocale}/thoughts/`,
    lastModified: new Date(),
    alternates: {languages: alternateLanguages('/thoughts')},
  });

  for (const thought of thoughts) {
    entries.push({
      url: `${SITE_URL}/${defaultLocale}/thoughts/${thought.slug}/`,
      lastModified: new Date(thought.date),
      alternates: {languages: alternateLanguages(`/thoughts/${thought.slug}`)},
    });
  }

  return entries;
}
