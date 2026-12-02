import type { Metadata, Viewport } from 'next';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://cristiandopi.com.br'),
  title: 'Para sempre, Cris · Cristian Douglas Piovesan',
  description: 'Um lugar para celebrar a vida de Cristian Douglas Piovesan e guardar suas fotografias, histórias e lembranças. 18.12.1988 — 19.01.2026.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Para sempre, Cris',
    description: 'Uma vida. Inúmeras histórias. Memórias que permanecem.',
    url: 'https://cristiandopi.com.br',
    locale: 'pt_BR',
    siteName: 'Para sempre, Cris',
    type: 'website',
    images: [{ url: '/images/2.jpeg', width: 1080, height: 1440, alt: 'Cristian Douglas Piovesan' }],
  },
  icons: { icon: '/favicon.svg' },
};

export const viewport: Viewport = { themeColor: '#101a24', colorScheme: 'dark light' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
