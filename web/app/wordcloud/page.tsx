"use client";

import { Controls, Loading, PageHeader, SelectField } from "@/components/ui";
import WordCloud from "@/components/WordCloud";
import { type WordCount, useJson } from "@/lib/data";
import { useUrlState } from "@/lib/useUrlState";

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
  const [year, setYear] = useUrlState("year", DEFAULT_YEAR);
  const [country, setCountry] = useUrlState("country", DEFAULT_COUNTRY);

  const source = useJson<WordCount[] | CountryShard>(wordsPath(year, country));

  let words: WordCount[] | null = null;
  if (source.data) {
    if (Array.isArray(source.data)) words = source.data;
    else words = year === ALL ? source.data.all : (source.data.years[year] ?? []);
  }

  return (
    <>
      <Controls>
        <SelectField
          label="Select a year"
          value={year}
          options={[
            ...index.years.map((value) => ({ value: String(value), label: String(value) })),
            { value: ALL, label: "Select All" },
          ]}
          onChange={setYear}
        />
        <SelectField
          label="Select a country"
          value={country}
          options={[
            ...index.countries.map((item) => ({ value: item.slug, label: item.name })),
            { value: ALL, label: "Select All" },
          ]}
          onChange={setCountry}
        />
      </Controls>
      {source.error ? (
        <Loading error={source.error} />
      ) : words === null ? (
        <Loading />
      ) : words.length === 0 ? (
        <p className="text-slate-600">There is no data for your selection. Please choose another selection.</p>
      ) : (
        <WordCloud words={words} />
      )}
    </>
  );
}

export default function WordCloudPage() {
  const index = useJson<WordCloudIndex>("/data/wordcloud/index.json");
  return (
    <>
      <PageHeader title="Word Cloud" caption="Key vocabulary for any country and year. Word size reflects frequency." />
      {index.data ? <WordCloudBody index={index.data} /> : <Loading error={index.error} />}
    </>
  );
}
