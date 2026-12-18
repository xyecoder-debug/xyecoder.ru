'use client';

import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';

// Re-keys the page content on navigation so the enter animation replays
// without remounting the layout (navbar, palette, effects stay put).
export function PageTransition({children}: {children: ReactNode}) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
