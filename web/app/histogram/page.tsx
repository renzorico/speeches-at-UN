"use client";

import Link from "next/link";
import { type CSSProperties, useMemo } from "react";
import { Field, Loading, MultiPick, Workspace, YearRange } from "@/components/ui";
import { countryOptions } from "@/lib/countries";
import { type CountsData, type Meta, useJson } from "@/lib/data";
import { pageAt } from "@/lib/pages";
import { DEFAULT_TOPIC, formatTopic, topicVars } from "@/lib/palette";
import { useUrlList, useUrlNumber, useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/histogram");

function HistogramBody({ meta, counts }: { meta: Meta; counts: CountsData }) {
  const [yearStart, setYearStart] = useUrlNumber("from", meta.yearMin);
  const [yearEnd, setYearEnd] = useUrlNumber("to", meta.yearMax);
  const [countries, setCountries] = useUrlList("countries", []);
  const [openTopic, setOpenTopic] = useUrlState("topic", DEFAULT_TOPIC);
  const countriesKey = countries.join("|");

  const topics = useMemo(() => {
    const chosen = new Set(
      countriesKey === "" ? [] : countriesKey.split("|").map((name) => meta.countries.indexOf(name)),
    );
    const totals = new Array<number>(meta.topics.length).fill(0);
    for (const [year, country, topic, count] of counts.rows) {
      if (year < yearStart || year > yearEnd) continue;
      if (chosen.size > 0 && !chosen.has(country)) continue;
      totals[topic] += count;
    }
    return meta.topics
      .map((topic, index) => ({ ...topic, total: totals[index] }))
      .sort((one, other) => other.total - one.total);
  }, [meta, counts, yearStart, yearEnd, countriesKey]);

  const max = Math.max(1, topics[0].total);
  const open = topics.find((topic) => topic.name === openTopic) ?? topics[0];

  return (
    <Workspace
      page={PAGE}
      style={topicVars(open.name)}
      controls={
        <>
          <Field label="Years">
            <YearRange
              min={meta.yearMin}
              max={meta.yearMax}
              value={[yearStart, yearEnd]}
              onChange={([start, end]) => {
                setYearStart(start);
                setYearEnd(end);
              }}
            />
          </Field>
          <Field label="Countries">
            <MultiPick
              label="Add a country"
              options={countryOptions(meta.countries)}
              selected={countries}
              onChange={setCountries}
              placeholder={countries.length === 0 ? "All countries" : "Add another"}
            />
          </Field>
        </>
      }
      read={
        <>
          <p className="finding">
            <em>{formatTopic(open.name)}</em>
          </p>
          <p>
            {open.total.toLocaleString("en-US")} paragraphs from {yearStart} to {yearEnd}.
          </p>
          <Field label="The words that define it for the model">
            <p>{open.words.join(", ")}</p>
          </Field>
          <p>
            <Link href={`/trends?${new URLSearchParams({ topics: open.name })}`}>See it over time</Link>
          </p>
          <p>
            <Link href={`/map?${new URLSearchParams({ topic: open.name })}`}>See it on the map</Link>
          </p>
        </>
      }
    >
      {topics[0].total === 0 ? (
        <p className="notice">These countries did not speak in these years.</p>
      ) : (
        <div className="view view--padded">
          <ol className="bars">
            {topics.map((topic) => (
              <li key={topic.name} style={{ ...topicVars(topic.name), "--share": topic.total / max } as CSSProperties}>
                <button type="button" aria-pressed={topic === open} onClick={() => setOpenTopic(topic.name)}>
                  <span>{formatTopic(topic.name)}</span>
                  <span>{topic.total.toLocaleString("en-US")}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Workspace>
  );
}

export default function HistogramPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");
  return meta.data && counts.data ? (
    <HistogramBody meta={meta.data} counts={counts.data} />
  ) : (
    <Loading page={PAGE} error={meta.error ?? counts.error} />
  );
}
