import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Nav from "@/components/Nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_DESCRIPTION =
  "Explore 8,000+ UN General Debate speeches from 1946–2021. Search, map, and compare how 193 countries spoke on 14 global topics using machine learning.";

export const metadata: Metadata = {
  title: { default: "UN Speeches — 75 Years of Diplomacy", template: "%s | UN Speeches" },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: "UN Speeches — 75 Years of Diplomacy",
    description: SITE_DESCRIPTION,
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Nav />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
          Data from the{" "}
          <a className="text-un-blue hover:underline" href="https://digitallibrary.un.org" target="_blank" rel="noreferrer">
            UN Digital Library
          </a>{" "}
          · Topic classification by Renzo Rico, Teresa Taló &amp; Louis Declée ·{" "}
          <a
            className="text-un-blue hover:underline"
            href="https://github.com/renzorico/speeches-at-UN"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </footer>
      </body>
    </html>
  );
}
