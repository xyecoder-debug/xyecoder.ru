'use client';

import {useLocale, useTranslations} from 'next-intl';
import {NotFoundTerminal} from '@/components/not-found-terminal';

export default function NotFound() {
  const locale = useLocale();
  const t = useTranslations('notFound');
  return (
    <NotFoundTerminal
      homeHref={`/${locale}/`}
      kitten={{label: t('kittenLabel'), meow: t('kittenMeow')}}
    />
  );
}
