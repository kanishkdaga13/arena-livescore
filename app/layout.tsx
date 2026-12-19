import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import { RealtimeMatches } from "@/components/realtime-matches";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { themeScript } from "@/components/theme-toggle";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700", "800", "900"], style: ["normal", "italic"], variable: "--font-display-face", display: "swap" });

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Arena · Live scores", template: "%s · Arena" },
  description: "Live scores, fixtures, results and medal tables for Arena, the inter-college sports fest of BITS Pilani, Hyderabad Campus.",
  applicationName: "Arena",
  appleWebApp: { capable: true, title: "Arena", statusBarStyle: "black-translucent" },
  openGraph: { type: "website", siteName: "Arena", images: ["/og.png"] },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#101219" },
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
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
