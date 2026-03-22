import type { Metadata, Viewport } from 'next';
import { Providers } from '@/components/Providers';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title:       { default: 'NeuralDash Studio', template: '%s · NeuralDash' },
  description: 'Visual dashboard builder with live data editing. Create, share, and embed beautiful dashboards.',
  keywords:    ['dashboard', 'analytics', 'data visualization', 'charts', 'no-code'],
  authors:     [{ name: 'NeuralDash Studio' }],
  manifest:    '/manifest.json',
  // Apple / iOS
  appleWebApp: {
    capable:         true,
    statusBarStyle:  'black-translucent',
    title:           'NeuralDash',
    startupImage:    '/apple-touch-icon.png',
  },
  icons: {
    icon:  [
      { url: '/favicon.ico',              sizes: '32x32',  type: 'image/png' },
      { url: '/icons/icon-192x192.png',   sizes: '192x192',type: 'image/png' },
      { url: '/icons/icon-512x512.png',   sizes: '512x512',type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type:        'website',
    title:       'NeuralDash Studio',
    description: 'Visual dashboard builder with live data editing',
    siteName:    'NeuralDash Studio',
  },
};

export const viewport: Viewport = {
  width:         'device-width',
  initialScale:  1,
  // Allow pinch-zoom on mobile (maximumScale: 1 blocks it — removed)
  themeColor:    [
    { media: '(prefers-color-scheme: dark)',  color: '#07070E' },
    { media: '(prefers-color-scheme: light)', color: '#F4F4F8' },
  ],
  viewportFit:   'cover',  // required for safe-area-inset on iOS notch devices
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
