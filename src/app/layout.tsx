import type { Metadata, Viewport } from "next";
import { EB_Garamond, Inter } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const sans = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const serif = EB_Garamond({ variable: "--font-garamond", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://rayanknows.com"),
  title: "Rayan Knows — Rayan a lu votre conversation",
  description: "Envoie ta conversation WhatsApp ou tes DM Instagram. Rayan lit chaque message et te dit ce qu'il en pense vraiment.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Set by the proxy from the /fr, /en… prefix (the dashboard and dev pages have none)
  const lang = (await headers()).get("x-rk-locale") ?? "fr";
  return (
    <html lang={lang} className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
