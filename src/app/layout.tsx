import type { Metadata, Viewport } from "next";
import { Kalnia, Mona_Sans, Martian_Mono } from "next/font/google";
import "./globals.css";
import { identity } from "@/data/profile";
import { introBootScript } from "@/lib/intro-boot";
import SmoothScroll from "@/components/providers/SmoothScroll";

// display: a sharp, high-contrast serif with a width axis (title cards)
const kalnia = Kalnia({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-kalnia",
  display: "swap",
});

// text: a precise grotesk for reading
const mona = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
  display: "swap",
});

// labels, slates and the HUD
const martian = Martian_Mono({
  subsets: ["latin"],
  variable: "--font-martian",
  display: "swap",
});

const description =
  "AI engineer in Hyderabad building agentic pipelines, voice AI agents, and automations that run in production. B.Tech AI, published researcher (ICICC-2025, Springer).";

export const metadata: Metadata = {
  title: `${identity.name} — AI Engineer`,
  description,
  keywords: [
    "AI Engineer",
    "Agentic AI",
    "n8n",
    "Voice AI",
    "LLM",
    "RAG",
    "Automation",
    "Hyderabad",
  ],
  authors: [{ name: identity.name }],
  // ?v= busts the old icon that browsers keep cached under the same URL
  icons: { icon: [{ url: "/favicon.png?v=2", type: "image/png", sizes: "64x64" }] },
  openGraph: {
    title: `${identity.name} — AI Engineer`,
    description,
    type: "website",
    siteName: identity.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${identity.name} — AI Engineer`,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${kalnia.variable} ${mona.variable} ${martian.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: introBootScript }} />
      </head>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
