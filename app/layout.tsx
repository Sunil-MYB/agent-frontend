import type { Metadata, Viewport } from 'next';
import '@livekit/components-styles';
import './globals.css';

export const metadata: Metadata = {
  title: "MetaMate - your demo's best teammate",
  description: 'Live AI product demos with a human teammate one click away.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#6d4aff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased font-sans">{children}</body>
    </html>
  );
}
