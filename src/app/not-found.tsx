import type {Metadata} from 'next';
import {routing} from '@/i18n/routing';
import {NotFoundTerminal} from '@/components/not-found-terminal';
import {MotionSync} from '@/components/motion-sync';
import {GlobalBackground} from '@/components/fx';
import {MOTION_INIT_SCRIPT} from '@/lib/motion';
import '@/app/globals.css';

export const metadata: Metadata = {
  title: '404 — page not found',
};

export default function RootNotFound() {
  return (
    <html lang={routing.defaultLocale} className="dark" suppressHydrationWarning>
      <body className="antialiased bg-black font-sans">
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;if(localStorage.getItem('xyecoder-theme')==='light')d.dataset.theme='light';if(localStorage.getItem('xyecoder-crt')==='on')d.dataset.crt='on';}catch(e){}})();`,
          }}
        />
        <script dangerouslySetInnerHTML={{__html: MOTION_INIT_SCRIPT}} />
        <GlobalBackground />
        <MotionSync />
        <NotFoundTerminal homeHref="/" />
      </body>
    </html>
  );
}
