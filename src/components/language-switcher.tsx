'use client';

import {useState, useEffect} from 'react';
import {useLocale} from 'next-intl';
import {useRouter, usePathname} from '@/i18n/navigation';
import {routing} from '@/i18n/routing';
import {Globe} from 'lucide-react';
import {trackEvent} from '@/lib/analytics';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const localeLabels: Record<string, string> = {
  ru: 'RU',
  en: 'EN',
};

export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  function onLocaleChange(newLocale: string) {
    trackEvent('language_switch', {from: locale, to: newLocale});
    router.replace(pathname, {locale: newLocale});
  }

  if (!mounted) return null;

  return (
    <Select value={locale} onValueChange={onLocaleChange}>
      <SelectTrigger
        size="sm"
        aria-label="Select language"
        className="group h-7 gap-1.5 rounded-full border-hairline bg-surface-1 px-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 transition-[border-color,background-color,color] duration-200 hover:border-hairline-strong hover:bg-surface-2 hover:text-ink-1 focus-visible:border-signal/50 focus-visible:ring-signal/30 dark:bg-surface-1 dark:hover:bg-surface-2"
      >
        <Globe className="h-3 w-3 text-ink-3 transition-transform duration-300 group-hover:rotate-12 group-data-[state=open]:rotate-12 group-data-[state=open]:text-signal" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-xl border-white/10 bg-[#0c0c0c] text-white shadow-[0_18px_40px_-20px_rgba(0,0,0,0.8)]">
        {routing.locales.map((l) => (
          <SelectItem
            key={l}
            value={l}
            className="rounded-lg font-mono text-[11px] tracking-[0.08em] text-white/80 focus:bg-[var(--surface-2)] focus:text-[var(--ink-1)]"
          >
            {localeLabels[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
