import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import { LaunchSplash } from './components/LaunchSplash';
import { ServiceWorkerRegistrar } from './components/ServiceWorkerRegistrar';
import './globals.css';

export const metadata: Metadata = {
  title: 'BuktiTagih AI | Asisten Pengaduan Pinjol & Bukti Digital',
  description:
    'Rapikan bukti penagihan pinjol langkah demi langkah menjadi berkas pengaduan resmi. Cek legalitas OJK, sensor data pribadi, dan kendali penuh persetujuan di tangan Anda.',
  manifest: '/manifest.json',
  applicationName: 'BuktiTagih AI',
  appleWebApp: {
    capable: true,
    title: 'BuktiTagih AI',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#07090C',
  viewportFit: 'cover',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('buktitagih_theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}else{document.documentElement.setAttribute('data-theme','light');}}catch(e){document.documentElement.setAttribute('data-theme','light');}try{if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true){document.documentElement.dataset.launchSplash='pending';}}catch(e){}})();`;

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
      <body suppressHydrationWarning>
        <LaunchSplash />
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
