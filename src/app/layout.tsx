import type { Metadata, Viewport } from 'next';
import { Geist, Instrument_Serif, Inter, JetBrains_Mono } from 'next/font/google';
import type React from 'react';

import './globals.css';
import { cn } from '@/lib/utils';

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const instrumentSerif = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-instrument', display: 'swap' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Coopera · Toko Koperasi Tani', template: '%s · Coopera' },
  description: 'Belanja hasil panen petani anggota koperasi secara online: beras, sayuran, bumbu, buah, dan olahan petani. Pembayaran aman, pesanan divalidasi petugas koperasi.',
  applicationName: 'Coopera',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  // iPhone: "Add to Home Screen" opens the store full-screen without Safari bars.
  appleWebApp: { capable: true, title: 'Coopera', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0f2a0f',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={cn(inter.variable, instrumentSerif.variable, jetbrainsMono.variable, 'font-sans', geist.variable)}
    >
      <body>{children}</body>
    </html>
  );
}
