import type { Metadata } from 'next';
import { Archivo, Fira_Code, Inter, JetBrains_Mono, Poppins, Roboto } from 'next/font/google';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' });

// Only some portfolio templates use these, so pages fetch them when they do.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', preload: false });
const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-roboto', preload: false });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-poppins', preload: false });
const firaCode = Fira_Code({ subsets: ['latin'], variable: '--font-fira-code', preload: false });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', preload: false });

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://devfolioapp.cloud';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: 'DevFolio: a developer portfolio built from your GitHub',
    template: '%s · DevFolio',
  },
  description:
    'Type a GitHub username and get case studies of the best repos, screenshots of live sites and a resume PDF. Claim the page to edit and publish it.',
  keywords: [
    'developer portfolio',
    'portfolio builder',
    'resume builder',
    'software engineer resume',
    'static site export',
    'github portfolio',
    'devfolio',
  ],
  applicationName: 'DevFolio',
  authors: [{ name: 'DevFolio' }],
  creator: 'DevFolio',
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: appUrl,
    siteName: 'DevFolio',
    title: 'DevFolio: a developer portfolio built from your GitHub',
    description: 'Type a GitHub username. Get case studies, live screenshots and a resume PDF.',
    images: ['/og/site/home'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevFolio: a developer portfolio built from your GitHub',
    description: 'Type a GitHub username. Get case studies, live screenshots and a resume PDF.',
    images: ['/og/site/home'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${inter.variable} ${roboto.variable} ${poppins.variable} ${firaCode.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
