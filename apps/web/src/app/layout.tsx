import type { Metadata, Viewport } from "next";
import { Boldonse, Cairo, Figtree } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
// Next has no fallback metrics for Boldonse, so skip the size-adjusted fallback.
const boldonse = Boldonse({ variable: "--font-boldonse", weight: "400", subsets: ["latin"], adjustFontFallback: false });
const cairo = Cairo({ variable: "--font-cairo", weight: "600", subsets: ["arabic"] });

const title = "YM Sisters Annual Leadership Form";
const description = "Share your role, skills and involvement with YM Sisters.";

export const metadata: Metadata = {
  // Makes the link preview image an absolute URL. Locally and on preview deployments Next uses the current host.
  metadataBase: new URL(process.env.VERCEL_ENV === "production" ? "https://ymleadership.app" : "http://localhost:3000"),
  title,
  description,
  applicationName: "YM Sisters Leadership",
  openGraph: { title, description, url: "/", siteName: "YM Sisters Leadership", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f8f5e8" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} ${boldonse.variable} ${cairo.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
