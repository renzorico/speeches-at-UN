import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Shell from "@/components/Shell";
import "./globals.css";

// Drawn for a newsroom: heavy, clear headlines.
const grotesk = Schibsted_Grotesk({ variable: "--font-grotesk", subsets: ["latin", "latin-ext"] });

const SITE_TITLE = "UN Speeches: the General Debate, 1946 to 2021";
const SITE_DESCRIPTION =
  "What governments have said to the world every year since 1946: more than 8,000 speeches from the UN General Debate, classified by topic, mapped and searchable.";

export const metadata: Metadata = {
  metadataBase: new URL("https://speeches-at-un.vercel.app"),
  title: { default: SITE_TITLE, template: "%s | UN Speeches" },
  description: SITE_DESCRIPTION,
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={grotesk.variable}>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
