import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import { MotionProvider } from '@/components/motion/MotionProvider';
import { Header } from '@/components/ui/Header';
import { Footer } from '@/components/ui/Footer';
import { CartDrawer } from '@/components/ui/CartDrawer';
import { FloatingCursor } from '@/components/ui/FloatingCursor';
import { SceneCanvasLoader } from '@/components/webgl/SceneCanvasLoader';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const DEFAULT_SITE_URL = 'https://copperwoodpantry.pages.dev';

function getSiteMetadataBase(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) return new URL(DEFAULT_SITE_URL);
  try {
    return new URL(raw);
  } catch {
    return new URL(DEFAULT_SITE_URL);
  }
}

export const metadata: Metadata = {
  metadataBase: getSiteMetadataBase(),
  title: {
    default: 'COPPERWOOD — Artisanal Preserves',
    template: '%s — COPPERWOOD',
  },
  description:
    'Small-batch fruit preserves and orchard condiments, cooked slowly and jarred in glass.',
  applicationName: 'COPPERWOOD',
  keywords: [
    'artisanal preserves',
    'fruit preserves',
    'orchard pantry',
    'small-batch food',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'COPPERWOOD',
    title: 'COPPERWOOD — Artisanal Preserves',
    description:
      'Small-batch fruit preserves and orchard condiments, cooked slowly and jarred in glass.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'COPPERWOOD artisanal preserves',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'COPPERWOOD — Artisanal Preserves',
    description:
      'Small-batch fruit preserves and orchard condiments, cooked slowly and jarred in glass.',
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="bg-cream text-ink font-sans antialiased">
        <MotionProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-full focus:border focus:border-ink focus:bg-cream focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:uppercase focus:tracking-[0.16em] focus:text-ink"
          >
            Skip to main content
          </a>
          <Header />
          <SceneCanvasLoader />
          <main id="main-content" tabIndex={-1} className="relative focus:outline-none">
            {children}
          </main>
          <Footer />
          <CartDrawer />
          <FloatingCursor />
        </MotionProvider>
      </body>
    </html>
  );
}
