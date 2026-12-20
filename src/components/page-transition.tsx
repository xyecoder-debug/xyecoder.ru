'use client';

import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';
import {PixelBurst} from '@/components/fx/pixel-burst';

// Enter-only page transition: re-keying the wrapper on navigation replays the
// CSS enter (opacity + a 4px rise, see `.page-enter` in globals.css) without
// remounting the layout (navbar, palette, effects stay put) and without an
// exit phase, so the next page is never held back waiting for the old one.
// Duration/easing come from CSS and are shortened by html[data-motion-level].
// The pixel-burst layer sits outside the keyed wrapper: it listens globally
// and must keep its listener (and live particles) across navigations.
export function PageTransition({children}: {children: ReactNode}) {
  const pathname = usePathname();
  return (
    <>
      <PixelBurst />
      <div key={pathname} className="page-enter" data-page-enter={pathname}>
        {children}
      </div>
    </>
  );
}
