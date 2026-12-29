import type { Metadata } from "next";
import { Instrument_Serif, Manrope, Noto_Sans_Bengali } from "next/font/google";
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

const bengali = Noto_Sans_Bengali({
  weight: ["400", "500", "600"],
  subsets: ["bengali"],
  variable: "--font-noto-bengali",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Uddol — flights, stays and visas, arranged with care",
    template: "%s · Uddol",
  },
  description:
    "Uddol is a Bangladesh-based travel platform for flights, stays, holidays and visas. Placeholder copy — final content pending.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${instrument.variable} ${manrope.variable} ${bengali.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
