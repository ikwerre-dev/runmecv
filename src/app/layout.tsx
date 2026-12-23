import "./globals.css";
import type { Metadata } from "next";
import { Fredoka, Instrument_Sans } from "next/font/google";

const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-fredoka",
});

const title = "RunMeCV: convert your portfolio to a resume";
const description = "Paste your portfolio link and get a CV written from what's on it.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://runmecv.pxxl.pro"),
  title,
  description,
  openGraph: { type: "website", siteName: "RunMeCV", title, description, url: "/" },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${instrument.variable} ${fredoka.variable}`}>
      <body>{children}</body>
    </html>
  );
}
