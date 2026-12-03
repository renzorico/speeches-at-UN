"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PAGES } from "@/lib/pages";


export default function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="shrink-0 font-semibold text-un-navy">
          UN Speeches
        </Link>
        <ul className="flex gap-4 overflow-x-auto text-sm">
          {PAGES.map((page) => {
            const active = pathname === page.href;
            return (
              <li key={page.href} className="shrink-0">
                <Link
                  href={page.href}
                  aria-current={active ? "page" : undefined}
                  className={active ? "font-medium text-un-blue" : "text-slate-600 hover:text-slate-900"}
                >
                  {page.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
