"use client";

import Link from "next/link";
import { useRef } from "react";
import { HOME, PAGES, type Page } from "@/lib/pages";

export default function Nav({ page }: { page: Page }) {
  const menu = useRef<HTMLDivElement>(null);
  const isCurrent = (item: Page) => (item === page ? "page" : undefined);

  return (
    <header className="bar">
      <Link href="/" className="bar__name" aria-current={isCurrent(HOME)}>
        {HOME.label}
      </Link>
      <nav aria-label="Main" className="bar__links">
        {PAGES.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isCurrent(item)}>
            {item.label}
          </Link>
        ))}
      </nav>
      <button type="button" className="bar__menu" popoverTarget="menu">
        Menu
      </button>
      <div id="menu" popover="auto" ref={menu} className="menu">
        <button type="button" className="menu__close" popoverTarget="menu" popoverTargetAction="hide">
          Close
        </button>
        <nav aria-label="Menu">
          {[HOME, ...PAGES].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item)}
              onClick={() => menu.current?.hidePopover()}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
