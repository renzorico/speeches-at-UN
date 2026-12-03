import Link from "next/link";
import { PAGES } from "@/lib/pages";

const TOPIC_TABLE: [string, string][] = [
  ["Peace War Security", "Conflicts, ceasefires, arms control, peacekeeping"],
  ["Climate Environment", "Climate change, biodiversity, pollution"],
  ["Sustainable Development Poverty", "SDGs, development aid, poverty reduction"],
  ["Global Health Pandemics", "Health systems, disease, COVID-19"],
  ["Human Rights Democracy", "Rights, judicial systems, governance"],
  ["Gender Equality Inclusion", "Women's rights, inclusion, discrimination"],
  ["Migration Refugees Displacement", "Displacement, asylum, migration policy"],
  ["Humanitarian Crises", "Emergency relief, food security, disaster response"],
  ["Global Economy Trade Debt", "Trade, debt, financial systems"],
  ["Multilateralism UN Reform", "UN system, multilateral cooperation, reform"],
  ["Decolonization Historical Justice", "Colonial history, reparations, self-determination"],
  ["Crime Terrorism Illicit Flows", "Terrorism, drug trafficking, cybercrime"],
  ["Technology AI Cyber", "Digital technology, AI, cyber security"],
  ["Regional Geopolitical", "Regional conflicts, bilateral relations, geopolitics"],
];

const STATS = [
  { label: "Speeches", value: "8,000+" },
  { label: "Paragraphs", value: "117,496" },
  { label: "Years covered", value: "1946 – 2021" },
];

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-4xl font-semibold tracking-tight text-un-navy">
          UN General Debate Speeches — 75 Years of Diplomacy
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-slate-700">
          Every year since 1946, world leaders gather at the United Nations General Assembly to address the
          international community. This app explores <strong>75 years of those speeches</strong> (1946–2021), covering
          statements from 193 member states.
        </p>
        <p className="mt-3 max-w-3xl text-slate-700">
          The corpus contains over <strong>8,000 speeches</strong>, broken into <strong>117,000+ paragraphs</strong> and
          classified into 14 thematic topics using machine learning (Sentence Transformers + cosine similarity).
        </p>
      </section>

      <section aria-label="Corpus size" className="grid gap-4 sm:grid-cols-3">
        {STATS.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-slate-200 p-4">
            <div className="text-sm text-slate-500">{stat.label}</div>
            <div className="text-2xl font-semibold text-slate-900">{stat.value}</div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-semibold">What can you explore?</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PAGES.map((page) => (
            <li key={page.href}>
              <Link
                href={page.href}
                className="block h-full rounded-lg border border-slate-200 p-4 transition-colors hover:border-un-blue"
              >
                <div className="font-medium text-un-navy">{page.label}</div>
                <div className="mt-1 text-sm text-slate-600">{page.description}</div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-2xl font-semibold">Topics</h2>
        <p className="mb-4 max-w-3xl text-slate-700">
          Speeches are classified into 14 thematic topics. Paragraphs that don&apos;t fit any topic (generic diplomatic
          language, procedural text) are excluded from all visualisations.
        </p>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2 font-medium">Topic</th>
                <th className="px-4 py-2 font-medium">What it covers</th>
              </tr>
            </thead>
            <tbody>
              {TOPIC_TABLE.map(([topic, covers]) => (
                <tr key={topic} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium">{topic}</td>
                  <td className="px-4 py-2 text-slate-600">{covers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <details className="rounded-lg border border-slate-200 p-4">
          <summary className="cursor-pointer text-lg font-semibold">Methodology</summary>
          <div className="mt-4 max-w-3xl space-y-4 text-slate-700">
            <div>
              <h3 className="font-semibold">Dataset</h3>
              <p>
                UN General Debate speeches from the{" "}
                <a className="text-un-blue hover:underline" href="https://digitallibrary.un.org">
                  UN Digital Library
                </a>
                , covering 1946–2021 across 193 member states. Raw speeches were split into individual paragraphs using
                sentence-boundary detection, yielding 117,496 paragraph-level records.
              </p>
            </div>
            <div>
              <h3 className="font-semibold">Topic classification</h3>
              <p>
                Paragraphs were embedded using the <code>all-mpnet-base-v2</code> model (Sentence Transformers) and
                classified to one of 15 topics via cosine similarity against hand-authored topic anchor texts. Each
                paragraph is assigned a topic and a similarity score. Paragraphs with low similarity across all topics
                fall into a catch-all class and are excluded from all visualisations — this filters out generic
                diplomatic boilerplate and procedural text.
              </p>
            </div>
            <div>
              <h3 className="font-semibold">UMAP — speech similarity map</h3>
              <p>
                Paragraph embeddings are aggregated to speech level (country × year × topic) and projected to 2D using
                UMAP. UMAP preserves local neighbourhood structure — countries placed close together used similar
                language when discussing that topic.
              </p>
            </div>
            <div>
              <h3 className="font-semibold">Caveats</h3>
              <p>
                Classification is probabilistic. Speeches before 1970 are sparser. The Technology AI Cyber topic
                naturally has few matches in early decades. Country name disambiguation is heuristic. Word clouds are
                built from precomputed word counts (top 100 terms per country and year).
              </p>
            </div>
            <p>Team: Renzo Rico, Teresa Taló &amp; Louis Declée</p>
          </div>
        </details>
      </section>
    </div>
  );
}
