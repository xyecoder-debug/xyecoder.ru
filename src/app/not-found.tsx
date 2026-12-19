import type {Metadata} from 'next';
import {Geist, Geist_Mono} from 'next/font/google';
import {routing} from '@/i18n/routing';
import {NotFoundTerminal} from '@/components/not-found-terminal';
import {MotionSync} from '@/components/motion-sync';
import {MOTION_INIT_SCRIPT} from '@/lib/motion';
import '@/app/globals.css';

const geistSans = Geist({subsets: ['latin'], variable: '--font-geist-sans'});
const geistMono = Geist_Mono({subsets: ['latin'], variable: '--font-geist-mono'});

export const metadata: Metadata = {
  title: '404 — page not found',
};

export default function RootNotFound() {
  return (
    <html lang={routing.defaultLocale} className="dark" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-black`}>
        <script dangerouslySetInnerHTML={{__html: MOTION_INIT_SCRIPT}} />
        <MotionSync />
        <NotFoundTerminal homeHref="/" />
      </body>
    </html>
  );
}
