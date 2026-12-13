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

export const metadata: Metadata = {
  title: 'ATELIER VERGER — Artisanal Preserves',
  description:
    'Small-batch fruit preserves, slow-braised vegetables, and orchard condiments jarred in glass in Nancy, Lorraine.',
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
          <Header />
          <div className="fixed inset-0 z-10 pointer-events-none" aria-hidden="true">
            <SceneCanvasLoader />
          </div>
          <main className="relative">{children}</main>
          <Footer />
          <CartDrawer />
          <FloatingCursor />
        </MotionProvider>
      </body>
    </html>
  );
}
