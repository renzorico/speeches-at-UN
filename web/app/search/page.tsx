"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Controls, Loading, PageHeader, SelectField } from "@/components/ui";
import { type Meta, useJson } from "@/lib/data";
import { extractSnippet, highlightSegments, queryTerms } from "@/lib/snippet";
import { formatTopic } from "@/lib/topics";
import { useUrlState } from "@/lib/useUrlState";

const ALL_TOPICS = "";
const MAX_RESULTS = 50;
const SORT_OPTIONS = [
  { value: "recent", label: "Most recent" },
  { value: "oldest", label: "Oldest first" },
];

interface SearchResult {
  year: number;
  country: string;
  iso: string | null;
  topic: string;
  text: string;
}

interface SearchResponse {
  total: number;
  results: SearchResult[];
}

interface SearchState {
  key: string;
  data: SearchResponse | null;
  error: string | null;
}

interface SearchFormProps {
  topics: { value: string; label: string }[];
  initialQuery: string;
  initialTopic: string;
  initialSort: string;
  onSubmit: (query: string, topic: string, sort: string) => void;
}

function SearchForm({ topics, initialQuery, initialTopic, initialSort, onSubmit }: SearchFormProps) {
  const [query, setQuery] = useState(initialQuery);
  const [topic, setTopic] = useState(initialTopic);
  const [sort, setSort] = useState(initialSort);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit(query.trim(), topic, sort);
  }

  return (
    <form onSubmit={handleSubmit} role="search">
      <Controls>
        <div>
          <label htmlFor="search-query" className="mb-1 block text-sm font-medium text-slate-700">
            Enter the text to search
          </label>
          <input
            id="search-query"
            type="search"
            value={query}
            maxLength={200}
            onChange={(event) => setQuery(event.target.value)}
            placeholder='e.g. war, "climate change", nuclear -weapons'
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 focus:border-un-blue focus:outline-none focus:ring-2 focus:ring-un-blue/30"
          />
        </div>
        <SelectField
          label="Topic"
          value={topic}
          options={[{ value: ALL_TOPICS, label: "All Topics" }, ...topics]}
          onChange={setTopic}
        />
        <SelectField label="Sort by" value={sort} options={SORT_OPTIONS} onChange={setSort} />
      </Controls>
      <button
        type="submit"
        className="mb-6 rounded-md bg-un-blue px-5 py-2 font-medium text-white hover:bg-un-navy focus:outline-none focus:ring-2 focus:ring-un-blue/50"
      >
        Search
      </button>
    </form>
  );
}

function ResultCard({ result, index, terms }: { result: SearchResult; index: number; terms: string[] }) {
  const snippet = extractSnippet(result.text, terms);
  return (
    <li className="rounded-lg border border-slate-200 p-4">
      <h3 className="font-semibold">
        {index}. Speech of {result.country} in <span className="underline">{result.year}</span>
        <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-600">
          {formatTopic(result.topic)}
        </span>
      </h3>
      <p className="mt-2 text-slate-800">
        {highlightSegments(snippet, terms).map((segment, position) =>
          segment.match ? (
            <mark key={position} className="bg-yellow-200 font-semibold">
              {segment.text}
            </mark>
          ) : (
            <span key={position}>{segment.text}</span>
          ),
        )}
      </p>
      <details className="mt-2 text-sm text-slate-600">
        <summary className="cursor-pointer text-un-blue">Show full paragraph</summary>
        <p className="mt-2">{result.text}</p>
      </details>
    </li>
  );
}

export default function SearchPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const [query, setQuery] = useUrlState("q", "");
  const [topic, setTopic] = useUrlState("topic", ALL_TOPICS);
  const [sort, setSort] = useUrlState("sort", "recent");
  const [state, setState] = useState<SearchState | null>(null);

  const requestKey = query ? `${query}\u0000${topic}\u0000${sort}` : "";

  useEffect(() => {
    if (!requestKey) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query, sort });
    if (topic) params.set("topic", topic);

    fetch(`/api/search?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as SearchResponse & { error?: string };
        if (!response.ok) throw new Error(body.error ?? `Search failed (${response.status})`);
        setState({ key: requestKey, data: body, error: null });
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") setState({ key: requestKey, data: null, error: error.message });
      });
    return () => controller.abort();
  }, [requestKey, query, topic, sort]);

  const current = state && state.key === requestKey ? state : null;
  const terms = queryTerms(query);
  const topicOptions = (meta.data?.topics ?? []).map((item) => ({ value: item.name, label: formatTopic(item.name) }));

  function handleSubmit(nextQuery: string, nextTopic: string, nextSort: string) {
    setQuery(nextQuery);
    setTopic(nextTopic);
    setSort(nextSort);
  }

  return (
    <>
      <PageHeader
        title="Speech Search"
        caption="Search across all 117,000+ paragraphs. Words match their inflections (war finds wars); use quotes for exact phrases and a minus sign to exclude a word."
      />
      <SearchForm
        key={`${query}|${topic}|${sort}`}
        topics={topicOptions}
        initialQuery={query}
        initialTopic={topic}
        initialSort={sort}
        onSubmit={handleSubmit}
      />

      {!query ? null : current === null ? (
        <Loading />
      ) : current.error ? (
        <Loading error={current.error} />
      ) : current.data && current.data.results.length > 0 ? (
        <section aria-live="polite">
          <p className="mb-4 rounded-lg bg-un-blue/10 p-3 text-sm">
            {current.data.total.toLocaleString("en-US")} paragraph(s) matched — showing the{" "}
            {Math.min(current.data.total, MAX_RESULTS)} {sort === "oldest" ? "oldest" : "most recent"}.
          </p>
          <ul className="space-y-4">
            {current.data.results.map((result, position) => (
              <ResultCard key={`${result.year}-${result.country}-${position}`} result={result} index={position + 1} terms={terms} />
            ))}
          </ul>
        </section>
      ) : (
        <p className="rounded-lg bg-amber-50 p-3 text-amber-900">This word is not present in any speech.</p>
      )}
    </>
  );
}
