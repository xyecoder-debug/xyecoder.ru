'use client';

import {useTranslations} from 'next-intl';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

type Device = {
  key: 'laptop' | 'keyboard' | 'mouse' | 'microphone';
  name: string;
  image: string;
  width: number;
  height: number;
  specKey: 'laptopSpecs' | 'keyboard' | 'mouse' | 'microphone';
  pendingModel?: boolean;
};

// Real product photos only (public/setup/SOURCES.md documents every source).
const DEVICES: Device[] = [
  {
    key: 'laptop',
    name: 'Gigabyte Gaming A16 3TH',
    image: '/setup/gigabyte-a16.webp',
    width: 640,
    height: 361,
    specKey: 'laptopSpecs',
  },
  {
    key: 'keyboard',
    name: 'Furycube IP68S',
    image: '/setup/furycube-ip68s.webp',
    width: 640,
    height: 640,
    specKey: 'keyboard',
  },
  {
    key: 'mouse',
    name: 'Attack Shark R1',
    image: '/setup/attack-shark-r1.webp',
    width: 640,
    height: 640,
    specKey: 'mouse',
  },
  {
    key: 'microphone',
    name: 'FIFINE',
    image: '/setup/fifine.webp',
    width: 640,
    height: 640,
    specKey: 'microphone',
    pendingModel: true,
  },
];

export function Setup() {
  const t = useTranslations('setup');

  return (
    <section id="setup" className="relative py-10 md:py-12">
      <div className="shell">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="kicker shrink-0">{t('heading')}</h2>
          <span aria-hidden className="h-px flex-1 bg-hairline" />
          <span className="hidden shrink-0 font-mono text-[10px] tracking-[0.04em] text-ink-3 sm:block">
            {t('subtitle')}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {DEVICES.map((device, index) => (
            <AnimatedReveal key={device.key} index={index} variant="up" margin="0px 0px 80px 0px">
              <div className="setup-card group h-full overflow-hidden rounded-xl border border-hairline bg-surface-1 hover:border-signal/35">
                <div className="flex h-24 items-center justify-center overflow-hidden border-b border-hairline bg-white p-2 sm:h-28">
                  <img
                    src={device.image}
                    alt={device.name}
                    width={device.width}
                    height={device.height}
                    loading="lazy"
                    decoding="async"
                    className="setup-photo h-full w-full object-contain"
                  />
                </div>
                <div className="p-3">
                  <p className="truncate font-mono text-[11px] leading-tight text-ink-1">{device.name}</p>
                  <p className="mt-1 font-mono text-[10px] leading-snug text-ink-3">
                    {t(device.specKey)}
                    {device.pendingModel ? ` · ${t('modelPending')}` : ''}
                  </p>
                </div>
              </div>
            </AnimatedReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
