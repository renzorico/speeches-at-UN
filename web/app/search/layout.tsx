import type { Metadata } from "next";

export const metadata: Metadata = { title: "Speech Search" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
