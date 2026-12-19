import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { RealtimeMatches } from "@/components/realtime-matches";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { themeScript } from "@/components/theme-toggle";
import "./globals.css";

/** One variable family across its width axis: narrow for numerals, normal for text. */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Arena · Live scores", template: "%s · Arena" },
  description: "Live scores, fixtures, results and medal tables for Arena, the inter-college sports fest of BITS Pilani, Hyderabad Campus.",
  applicationName: "Arena",
  appleWebApp: { capable: true, title: "Arena", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "Arena", images: ["/og.png"] },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
    { media: "(prefers-color-scheme: light)", color: "#f1f3f2" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <RealtimeMatches>{children}</RealtimeMatches>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
