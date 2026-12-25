import type { Metadata, Viewport } from 'next';
import { Noto_Sans_Devanagari } from 'next/font/google';
import { SessionProvider } from '@/components/Session';
import { I18nProvider } from '@/lib/i18n';
import './globals.css';

const font = Noto_Sans_Devanagari({ subsets: ['devanagari', 'latin'], weight: ['400', '500', '600', '700'], display: 'swap' });

export const metadata: Metadata = {
  title: 'निराधार पेन्शन कक्ष · Pension workflow',
  description: 'श्रावणबाळ व संजय गांधी निराधार योजना अर्जांचे काम / Shravanbal & Sanjay Gandhi Niradhar pension applications',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0f4c5c' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mr">
      <body className={font.className}>
        <I18nProvider>
          <SessionProvider>{children}</SessionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
