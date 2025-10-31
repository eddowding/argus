import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { TagCacheInitializer } from "@/components/TagCacheInitializer";
import MobileNavWrapper from "@/components/MobileNavWrapper";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Argus - Mary Poppins in Your Pocket",
    template: "%s | Argus"
  },
  description: "Text moments to WhatsApp. Timestamp everything. Actually remember what happened. Track your project's development with Argus' simple messaging platform.",
  keywords: ["parenting", "project development", "WhatsApp", "family logging", "milestone tracking", "Argus", "AI parenting assistant", "family context", "project tracking"],
  authors: [{ name: "Argus", url: "https://parentlog.app" }],
  creator: "Argus",
  publisher: "Argus",
  applicationName: "Argus",
  category: "Parenting",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/images/pocketpoppins_logo.png", type: "image/png" }
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ],
    shortcut: "/favicon.png",
  },
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://parentlog.app",
    siteName: "Argus",
    title: "Argus - Mary Poppins in Your Pocket",
    description: "Text moments to WhatsApp. Timestamp everything. Actually remember what happened. AI-powered parenting assistant that learns your family.",
    images: [
      {
        url: "https://parentlog.app/og-image.png",
        width: 1200,
        height: 630,
        alt: "Argus - AI Parenting Assistant",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@pocketpoppins",
    creator: "@pocketpoppins",
    title: "Argus - Mary Poppins in Your Pocket",
    description: "Text moments to WhatsApp. Timestamp everything. Actually remember what happened. AI-powered parenting assistant.",
    images: ["https://parentlog.app/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    title: "Argus",
    statusBarStyle: "black-translucent",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "your-google-verification-code",
    yandex: "your-yandex-verification-code",
  },
};

export default function RootLayout({
  projectren,
}: Readonly<{
  projectren: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="theme-color" content="#84CC16" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <TagCacheInitializer />
        {projectren}
        <MobileNavWrapper />
        <Analytics />
      </body>
    </html>
  );
}
