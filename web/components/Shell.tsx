"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Nav from "@/components/Nav";
import { pageAt } from "@/lib/pages";

/** The frame around every page. */
export default function Shell({ children }: { children: ReactNode }) {
  const page = pageAt(usePathname());

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav page={page} />
      <main id="main">{children}</main>
      <footer className="footer">
        <p>
          Speeches from the{" "}
          <a href="https://digitallibrary.un.org" target="_blank" rel="noreferrer">
            UN Digital Library
          </a>
          , 1946 to 2021. Not affiliated with the United Nations.
        </p>
        <p>
          By Renzo Rico, Teresa Taló and Louis Declée.{" "}
          <a href="https://github.com/renzorico/speeches-at-UN" target="_blank" rel="noreferrer">
            Source code
          </a>
          . More work at{" "}
          <a href="https://renzorico.com" target="_blank" rel="noreferrer">
            renzorico.com
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
