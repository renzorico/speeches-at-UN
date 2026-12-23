"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Field, Loading, type Option, Select, Switch, Workspace, yearOptions } from "@/components/ui";
import { countryOptions, formatCountry } from "@/lib/countries";
import { type Meta, useJson } from "@/lib/data";
import { pageAt } from "@/lib/pages";
import { DEFAULT_LIMIT, LIMITS } from "@/lib/search";
import { extractSnippet, highlightSegments, queryTerms } from "@/lib/snippet";
import { formatTopic, topicVars } from "@/lib/palette";
import { useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/search");
const ALL = "";
const NEWEST = "recent";
const OLDEST = "oldest";
const JUNK_TOPIC = "bla_bla";
const SUGGESTIONS = ['"put an end to mankind"', "apartheid", '"rising seas"', "Hiroshima", "vaccine", '"nuclear-weapon-free"', "dinosaurs"];
const LIMIT_OPTIONS: Option[] = LIMITS.map((limit) => ({ value: String(limit), label: String(limit) }));

interface SearchResult {
  year: number;
  country: string;
  iso: string | null;
  topic: string;
  text: string;
}

interface SearchState {
  key: string;
  results: SearchResult[];
  error: string | null;
}

function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  return highlightSegments(text, terms).map((segment, position) =>
    segment.match ? <mark key={position}>{segment.text}</mark> : <span key={position}>{segment.text}</span>,
  );
}

function Result({ result, terms }: { result: SearchResult; terms: string[] }) {
  const snippet = extractSnippet(result.text, terms);
  return (
    <li className="result">
      <p className="result__year">{result.year}</p>
      <div>
        <h2>
          {formatCountry(result.country)} <span style={topicVars(result.topic)}>{formatTopic(result.topic)}</span>
        </h2>
        <p>
          <Highlighted text={snippet} terms={terms} />
        </p>
        {snippet.length < result.text.length ? (
          <details>
            <summary>Read the whole paragraph</summary>
            <p>
              <Highlighted text={result.text} terms={terms} />
            </p>
          </details>
        ) : null}
      </div>
    </li>
  );
}

/** "the 10 most recent" when there are more, the exact number when that is all there is. */
function summary(found: number, limit: number, sort: string): string {
  if (found < limit) return `${found} ${found === 1 ? "paragraph matches" : "paragraphs match"}.`;
  return `Showing the ${limit} ${sort === OLDEST ? "oldest" : "most recent"} matches.`;
}

export default function SearchPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const [query, setQuery] = useUrlState("q", "");
  const [country, setCountry] = useUrlState("country", ALL);
  const [year, setYear] = useUrlState("year", ALL);
  const [topic, setTopic] = useUrlState("topic", ALL);
  const [sort, setSort] = useUrlState("sort", NEWEST);
  const [limitText, setLimit] = useUrlState("limit", String(DEFAULT_LIMIT));
  const [state, setState] = useState<SearchState | null>(null);

  // What is being typed. It follows the URL when that changes from somewhere else (a link, the back button).
  const [draft, setDraft] = useState(query);
  const [lastQuery, setLastQuery] = useState(query);
  if (query !== lastQuery) {
    setLastQuery(query);
    setDraft(query);
  }

  const limit = LIMITS.find((option) => String(option) === limitText) ?? DEFAULT_LIMIT;
  const params = new URLSearchParams({ q: query, sort, limit: String(limit) });
  if (country) params.set("country", country);
  if (year) params.set("year", year);
  if (topic) params.set("topic", topic);
  const requestKey = query ? params.toString() : "";

  useEffect(() => {
    if (!requestKey) return;
    const controller = new AbortController();
    fetch(`/api/search?${requestKey}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as { results: SearchResult[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? `Search failed (${response.status})`);
        setState({ key: requestKey, results: body.results, error: null });
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") setState({ key: requestKey, results: [], error: error.message });
      });
    return () => controller.abort();
  }, [requestKey]);

  /** Changing a filter also searches for whatever has been typed so far. */
  const withDraft = (setValue: (next: string) => void) => (next: string) => {
    setQuery(draft.trim());
    setValue(next);
  };

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setQuery(draft.trim());
  }

  const current = state?.key === requestKey ? state : null;
  const terms = queryTerms(query);
  const years = meta.data ? yearOptions(meta.data.yearMin, meta.data.yearMax) : [];
  const topics = [...(meta.data?.topics ?? []).map((item) => item.name), JUNK_TOPIC];

  return (
    <Workspace
      page={PAGE}
      scrolls
      controls={
        <>
          <Field label="Country">
            <Select
              label="Country"
              value={country}
              options={[{ value: ALL, label: "Any country" }, ...countryOptions(meta.data?.countries ?? [])]}
              onChange={withDraft(setCountry)}
            />
          </Field>
          <Field label="Year">
            <Select
              label="Year"
              value={year}
              options={[{ value: ALL, label: "Any year" }, ...years]}
              onChange={withDraft(setYear)}
            />
          </Field>
          <Field label="Topic">
            <Select
              label="Topic"
              value={topic}
              options={[
                { value: ALL, label: "Any topic" },
                ...topics.map((name) => ({ value: name, label: formatTopic(name) })),
              ]}
              onChange={withDraft(setTopic)}
            />
          </Field>
          <Field label="Order">
            <Switch
              label="Order"
              value={sort}
              options={[
                { value: NEWEST, label: "Newest" },
                { value: OLDEST, label: "Oldest" },
              ]}
              onChange={withDraft(setSort)}
            />
          </Field>
          <Field label="Results">
            <Switch
              label="Number of results"
              value={String(limit)}
              options={LIMIT_OPTIONS}
              onChange={withDraft(setLimit)}
            />
          </Field>
          <p className="note">Use quotation marks for an exact phrase, and a minus sign to leave a word out.</p>
        </>
      }
    >
      <form onSubmit={handleSubmit} role="search" className="search">
        <input
          type="search"
          aria-label="Words to search for"
          value={draft}
          maxLength={200}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search the speeches"
          autoComplete="off"
        />
        <button type="submit" className="button">
          Search
        </button>
      </form>

      {!query ? (
        <div className="suggestions">
          <p className="field__label">Try one of these</p>
          <ul>
            {SUGGESTIONS.map((word) => (
              <li key={word}>
                <button type="button" onClick={() => setQuery(word)}>
                  {word.replaceAll('"', "")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : current === null ? (
        <Loading />
      ) : current.error ? (
        <Loading error={current.error} />
      ) : current.results.length === 0 ? (
        <p className="notice">No paragraph matches this search. Try fewer filters or another word.</p>
      ) : (
        <section className="results" aria-live="polite">
          <p className="note">{summary(current.results.length, limit, sort)}</p>
          <ol>
            {current.results.map((result, position) => (
              <Result key={`${result.year}-${result.country}-${position}`} result={result} terms={terms} />
            ))}
          </ol>
        </section>
      )}
    </Workspace>
  );
}
