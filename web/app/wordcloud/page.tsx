"use client";

import { useRouter } from "next/navigation";
import { Field, Loading, Select, Workspace } from "@/components/ui";
import WordCloud from "@/components/WordCloud";
import { formatCountry } from "@/lib/countries";
import { useJson, type WordCount } from "@/lib/data";
import { pageAt } from "@/lib/pages";
import { useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/wordcloud");
const ALL = "all";
const DEFAULT_YEAR = "2016";
const DEFAULT_COUNTRY = "united-kingdom";

interface WordCloudIndex {
  countries: { name: string; slug: string }[];
  years: number[];
}

interface CountryShard {
  all: WordCount[];
  years: Record<string, WordCount[]>;
}

function wordsPath(year: string, country: string): string {
  if (country === ALL && year === ALL) return "/data/wordcloud/all.json";
  if (country === ALL) return `/data/wordcloud/year/${year}.json`;
  return `/data/wordcloud/country/${country}.json`;
}

function WordCloudBody({ index }: { index: WordCloudIndex }) {
  const router = useRouter();
  const [year, setYear] = useUrlState("year", DEFAULT_YEAR);
  const [country, setCountry] = useUrlState("country", DEFAULT_COUNTRY);
  const source = useJson<WordCount[] | CountryShard>(wordsPath(year, country));

  let words: WordCount[] | null = null;
  if (source.data) {
    if (Array.isArray(source.data)) words = source.data;
    else words = year === ALL ? source.data.all : (source.data.years[year] ?? []);
  }

  const countries = index.countries
    .map((item) => ({ value: item.slug, label: formatCountry(item.name) }))
    .sort((one, other) => one.label.localeCompare(other.label));

  function searchWord(word: string) {
    const params = new URLSearchParams({ q: word });
    const name = index.countries.find((item) => item.slug === country)?.name;
    if (name) params.set("country", name);
    if (year !== ALL) params.set("year", year);
    router.push(`/search?${params}`);
  }

  return (
    <Workspace
      page={PAGE}
      controls={
        <>
          <Field label="Country">
            <Select
              label="Country"
              value={country}
              options={[{ value: ALL, label: "All countries" }, ...countries]}
              onChange={setCountry}
            />
          </Field>
          <Field label="Year">
            <Select
              label="Year"
              value={year}
              options={[
                { value: ALL, label: "All years" },
                ...[...index.years].reverse().map((value) => ({ value: String(value), label: String(value) })),
              ]}
              onChange={setYear}
            />
          </Field>
          <p className="note">Click a word to read it in the speeches.</p>
        </>
      }
    >
      {source.error ? (
        <Loading error={source.error} />
      ) : words === null ? (
        <Loading />
      ) : words.length === 0 ? (
        <p className="notice">This country did not speak in this year.</p>
      ) : (
        <div className="view">
          <WordCloud words={words} onPick={searchWord} />
        </div>
      )}
    </Workspace>
  );
}

export default function WordCloudPage() {
  const index = useJson<WordCloudIndex>("/data/wordcloud/index.json");
  return index.data ? <WordCloudBody index={index.data} /> : <Loading page={PAGE} error={index.error} />;
}
