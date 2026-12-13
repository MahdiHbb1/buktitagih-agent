import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/public-sans';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';

export const metadata: Metadata = {
  title: 'BuktiTagih AI | Susun Bukti Penagihan Jadi Laporan Resmi',
  description:
    'Platform pendamping hukum digital dengan kendali penuh manusia untuk memverifikasi legalitas pinjaman daring OJK, menyensor data pribadi, dan menyusun laporan resmi.',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.svg',
    apple: '/logo-buktitagih.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF9F6' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0F17' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('buktitagih_theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}else if(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches){document.documentElement.setAttribute('data-theme','dark');}else{document.documentElement.setAttribute('data-theme','light');}}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
