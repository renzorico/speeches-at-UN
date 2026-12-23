"use client";

import { useMemo } from "react";
import Ribbons, { type RibbonPeriod } from "@/components/Ribbons";
import TopicTags from "@/components/TopicTags";
import { Field, Loading, MultiPick, Switch, Workspace } from "@/components/ui";
import { countryOptions, formatCountry } from "@/lib/countries";
import { type CountsData, type Meta, useJson } from "@/lib/data";
import { pageAt } from "@/lib/pages";
import { SHARED_TOPIC, TOPIC_ORDER } from "@/lib/palette";
import { useUrlList, useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/trends");
const SHARE = "1";
const COUNT = "0";
const PERIOD_YEARS = 5;
const MAX_COUNTRIES = 3;
const EVERYONE = "";

interface Chart {
  speaker: string;
  periods: RibbonPeriod[];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function buildChart(meta: Meta, counts: CountsData, topics: string[], speaker: string, share: boolean): Chart {
  const country = meta.countries.indexOf(speaker);
  const position = new Map(topics.map((name, index) => [meta.topics.findIndex((topic) => topic.name === name), index]));
  const periodOf = (year: number) => Math.floor(year / PERIOD_YEARS);
  const first = periodOf(meta.yearMin);
  const totals = Array.from({ length: periodOf(meta.yearMax) - first + 1 }, () => new Array<number>(topics.length).fill(0));
  for (const [year, rowCountry, topic, count] of counts.rows) {
    const index = position.get(topic);
    if (index === undefined || (speaker !== EVERYONE && rowCountry !== country)) continue;
    totals[periodOf(year) - first][index] += count;
  }
  return {
    speaker,
    periods: totals.map((values, at) => {
      const total = sum(values) || 1;
      return {
        label: String(Math.max(meta.yearMin, (first + at) * PERIOD_YEARS)),
        values: share ? values.map((value) => (value / total) * 100) : values,
      };
    }),
  };
}

function TrendsBody({ meta, counts }: { meta: Meta; counts: CountsData }) {
  const [chosen, setChosen] = useUrlList("topics", []);
  const [named, setCountries] = useUrlList("countries", []);
  const [mode, setMode] = useUrlState("pct", SHARE);
  const share = mode === SHARE;
  // The names come from the URL, where anything can be written.
  const countries = named.filter((name) => meta.countries.includes(name)).slice(0, MAX_COUNTRIES);
  const countriesKey = countries.join("|");
  // Every country talks about the UN itself, all the time. It would only push the rest down.
  const topics = useMemo(
    () => TOPIC_ORDER.filter((name) => name !== SHARED_TOPIC && meta.topics.some((topic) => topic.name === name)),
    [meta],
  );
  const charts = useMemo(
    () => (countriesKey === "" ? [EVERYONE] : countriesKey.split("|")).map((name) => buildChart(meta, counts, topics, name, share)),
    [meta, counts, topics, countriesKey, share],
  );
  const tallest = Math.max(1, ...charts.flatMap((chart) => chart.periods.map((period) => sum(period.values))));

  const toggle = (name: string) =>
    setChosen(chosen.includes(name) ? chosen.filter((item) => item !== name) : [...chosen, name]);

  return (
    <Workspace
      page={PAGE}
      controls={
        <>
          <Field label="Measure">
            <Switch
              label="Measure"
              value={share ? SHARE : COUNT}
              options={[
                { value: SHARE, label: "Share" },
                { value: COUNT, label: "Paragraphs" },
              ]}
              onChange={setMode}
            />
          </Field>
          <Field label={`Compare up to ${MAX_COUNTRIES} countries`}>
            <MultiPick
              label="Add a country"
              options={countryOptions(meta.countries)}
              selected={countries}
              onChange={(next) => setCountries(next.slice(-MAX_COUNTRIES))}
              placeholder={countries.length === 0 ? "All countries" : "Add another"}
            />
          </Field>
          <Field label="Highlight">
            <TopicTags topics={topics} active={chosen} onToggle={toggle} />
          </Field>
          <p className="note">Periods of five years. Talk about the UN itself is left out.</p>
        </>
      }
    >
      <div className="view">
        <div className="ribbons">
          {charts.map((chart) => (
            <Ribbons
              key={chart.speaker}
              title={chart.speaker === EVERYONE ? undefined : formatCountry(chart.speaker)}
              topics={topics}
              periods={chart.periods}
              tallest={tallest}
              chosen={chosen}
              onToggle={toggle}
              format={(value) => (share ? `${value < 1 ? "<1" : Math.round(value)}%` : Math.round(value).toLocaleString("en-US"))}
            />
          ))}
        </div>
      </div>
    </Workspace>
  );
}

export default function TrendsPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");
  return meta.data && counts.data ? (
    <TrendsBody meta={meta.data} counts={counts.data} />
  ) : (
    <Loading page={PAGE} error={meta.error ?? counts.error} />
  );
}
