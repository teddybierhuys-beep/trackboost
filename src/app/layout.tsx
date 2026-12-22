import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

const SITE_DESCRIPTION =
  "Reach real listeners with transparent, platform-safe music promotion: social advertising, discovery campaigns, playlist outreach and verified reporting.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  applicationName: "TrackBoost",
  openGraph: { type: "website", siteName: "TrackBoost", locale: "en", description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image" },
  title: { default: "TrackBoost — Professional music promotion for independent artists", template: "%s · TrackBoost" },
  description: SITE_DESCRIPTION,
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#07060a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-violet-600 focus:px-4 focus:py-2 focus:text-sm focus:text-white">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
