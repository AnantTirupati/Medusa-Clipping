import type { Metadata } from "next";
import { Press_Start_2P, VT323 } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const pixel = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});

const body = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const TITLE = "Medusa Clip — specialized gameplay clipping, free and on your PC";
const DESCRIPTION =
  "The clipper built specifically for gameplay: finds clutches, fails, and climaxes that generic tools miss. Vertical 9:16 clips with karaoke captions and auto-reframe — free, with your own AI key, processing everything on your PC.";
const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Medusa Clip — built for gameplay, your best clips on your PC",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://medusaclip.com"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Medusa Clip",
    locale: "en_US",
    url: "https://medusaclip.com",
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE.url],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${pixel.variable} ${body.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
