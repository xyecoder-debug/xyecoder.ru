'use client';

import {useTranslations} from 'next-intl';
import {AnimatedReveal} from '@/components/ui/animated-reveal';

type Device = {
  key: 'laptop' | 'keyboard' | 'mouse' | 'microphone';
  name: string;
  image: string;
  width: number;
  height: number;
  specKey: 'laptopSpecs' | 'keyboard' | 'mouse' | 'microphoneSpecs';
  /** Optical scale inside the shared stage: large silhouettes sit lower. */
  maxHeight: number;
  maxWidth: number;
};

// Real product photos only (public/setup/SOURCES.md documents every source).
// Each image is a transparent official render, so it sits directly on the card
// surface - no white plate - and the stage keeps all four at one optical scale.
const DEVICES: Device[] = [
  {
    key: 'laptop',
    name: 'Gigabyte Gaming A16 3TH',
    image: '/setup/gigabyte-a16.webp',
    width: 900,
    height: 549,
    specKey: 'laptopSpecs',
    maxHeight: 72,
    maxWidth: 94,
  },
  {
    key: 'keyboard',
    name: 'Furycube IP68S',
    image: '/setup/furycube-ip68s.webp',
    width: 900,
    height: 616,
    specKey: 'keyboard',
    maxHeight: 62,
    maxWidth: 96,
  },
  {
    key: 'mouse',
    name: 'Attack Shark R1',
    image: '/setup/attack-shark-r1.webp',
    width: 529,
    height: 900,
    specKey: 'mouse',
    maxHeight: 88,
    maxWidth: 60,
  },
  {
    key: 'microphone',
    name: 'FIFINE AmpliGame A6T',
    image: '/setup/fifine.webp',
    width: 843,
    height: 900,
    specKey: 'microphoneSpecs',
    maxHeight: 100,
    maxWidth: 82,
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
              <div className="setup-card group relative h-full overflow-hidden rounded-2xl border border-hairline bg-[var(--surface-solid)] p-3 hover:border-signal/35">
                <div className="relative flex h-28 items-center justify-center sm:h-32">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-4 inset-y-1 opacity-40"
                    style={{
                      backgroundImage:
                        'radial-gradient(var(--hairline-strong) 1px, transparent 1px)',
                      backgroundSize: '9px 9px',
                      WebkitMaskImage:
                        'radial-gradient(closest-side, #000 25%, transparent 78%)',
                      maskImage: 'radial-gradient(closest-side, #000 25%, transparent 78%)',
                    }}
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-1 inset-y-0 rounded-[50%] opacity-70 transition-opacity duration-500 group-hover:opacity-100"
                    style={{
                      background:
                        'radial-gradient(closest-side, color-mix(in oklab, var(--signal) 14%, transparent), transparent 78%)',
                    }}
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-[12%] left-1/2 h-2 w-[54%] -translate-x-1/2 rounded-[50%] bg-black/30 blur-[7px]"
                  />
                  <img
                    src={device.image}
                    alt={device.name}
                    width={device.width}
                    height={device.height}
                    loading="lazy"
                    decoding="async"
                    className="setup-photo relative max-w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)] transition-[transform,filter] duration-500 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.03] group-hover:drop-shadow-[0_16px_22px_rgba(0,0,0,0.4)]"
                    style={{maxHeight: `${device.maxHeight}%`, maxWidth: `${device.maxWidth}%`}}
                  />
                </div>

                <div className="relative mt-2 border-t border-hairline pt-2.5">
                  <p className="truncate font-mono text-[11px] leading-tight text-ink-1">
                    {device.name}
                  </p>
                  <p className="mt-1 font-mono text-[10px] leading-snug text-ink-2">
                    {t(device.specKey)}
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
