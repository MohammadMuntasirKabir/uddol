import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Manrope } from "next/font/google";
import localFont from "next/font/local";

import { JsonLd } from "@/components/json-ld";
import { seo } from "@/content/seo";
import { siteGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

const instrument = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const bengali = localFont({
  src: "./fonts/noto-sans-bengali-subset.woff2",
  weight: "500",
  variable: "--font-noto-bengali",
  display: "swap",
});

const OG_IMAGE = {
  url: "/og/uddol-og.png",
  width: 1200,
  height: 630,
  alt: "Uddol — flights, stays and visas from Bangladesh",
};

function metadataBaseUrl(): URL {
  try {
    return new URL(SITE_URL);
  } catch {
    return new URL("http://localhost:3200");
  }
}

export const metadata: Metadata = {
  metadataBase: metadataBaseUrl(),
  title: {
    default: seo.home.title,
    template: "%s · Uddol",
  },
  description: seo.home.description,
  applicationName: "Uddol",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Uddol",
    statusBarStyle: "default",
  },
  openGraph: {
    type: "website",
    siteName: "Uddol",
    locale: "en_BD",
    url: "/",
    title: seo.home.title,
    description: seo.home.description,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: seo.home.title,
    description: seo.home.description,
    images: [OG_IMAGE.url],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f0e4",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${instrument.variable} ${manrope.variable} ${bengali.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <JsonLd data={siteGraph()} />
        {children}
      </body>
    </html>
  );
}
