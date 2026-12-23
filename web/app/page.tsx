import Link from "next/link";
import Machine from "@/components/home/Machine";
import Race from "@/components/home/Race";
import css from "@/components/home/home.module.css";
import { PAGES } from "@/lib/pages";

export default function HomePage() {
  return (
    <>
      <section className={css.race}>
        <header className={css.title}>
          <h1>What is the world worried about?</h1>
          <p>
            A machine learning model read 76 years of UN speeches and found the main topic of every country, every year.
          </p>
        </header>
        <Race />
      </section>
      <Machine />
      <section className={css.section}>
        <header>
          <h2>Explore it yourself</h2>
        </header>
        <nav className={css.doors} aria-label="Explore">
          {PAGES.map((page) => (
            <Link key={page.href} href={page.href}>
              <strong>{page.label}</strong>
              {page.line}
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}
