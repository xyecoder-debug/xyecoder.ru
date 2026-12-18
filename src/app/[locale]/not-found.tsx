'use client';

import {useLocale} from 'next-intl';
import {NotFoundTerminal} from '@/components/not-found-terminal';

export default function NotFound() {
  const locale = useLocale();
  return <NotFoundTerminal homeHref={`/${locale}/`} />;
}
