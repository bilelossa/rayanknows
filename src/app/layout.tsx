import type { Metadata, Viewport } from "next";
import { EB_Garamond, Inter } from "next/font/google";
import "./globals.css";

const sans = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = EB_Garamond({ variable: "--font-garamond", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://rayanknows.com"),
  title: "Rayan Knows — Rayan a lu votre conversation",
  description: "Envoie ton export WhatsApp. Rayan lit chaque message et te dit ce qu'il en pense vraiment.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="mt-auto border-t border-line px-5 py-6 text-center text-sm text-muted">
          Rayan Knows · Une question ?{" "}
          <a href="mailto:support@rayanknows.com" className="underline">
            support@rayanknows.com
          </a>
        </footer>
      </body>
    </html>
  );
}
