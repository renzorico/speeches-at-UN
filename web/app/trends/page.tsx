"use client";

import type { Data } from "plotly.js";
import { useMemo } from "react";
import Plot from "@/components/Plot";
import { ChipToggleField, Controls, Loading, MultiPickField, PageHeader, ToggleField } from "@/components/ui";
import { type CountsData, type Meta, useJson } from "@/lib/data";
import { DEFAULT_TOPIC, formatTopic } from "@/lib/topics";
import { useUrlList, useUrlState } from "@/lib/useUrlState";

const DEFAULT_COUNTRY = "United States of America";

interface TrendsChartProps {
  meta: Meta;
  counts: CountsData;
  topics: string[];
  countries: string[];
  normalize: boolean;
}

function TrendsChart({ meta, counts, topics, countries, normalize }: TrendsChartProps) {
  const { traces, title, yLabel } = useMemo(() => {
    const topicIndexByName = new Map(meta.topics.map((topic, index) => [topic.name, index]));
    const countryIndexByName = new Map(meta.countries.map((country, index) => [country, index]));
    const selectedTopics = new Set(topics.map((name) => topicIndexByName.get(name)));
    const selectedCountries = new Set(countries.map((name) => countryIndexByName.get(name)));
    const hasCountries = countries.length > 0;

    const yearTotals = new Map<number, number>();
    const seriesByKey = new Map<string, Map<number, number>>();

    for (const [year, countryIndex, topicIndex, count] of counts.rows) {
      yearTotals.set(year, (yearTotals.get(year) ?? 0) + count);
      if (!selectedTopics.has(topicIndex)) continue;
      if (hasCountries && !selectedCountries.has(countryIndex)) continue;

      const key = hasCountries ? `${countryIndex}|${topicIndex}` : `${topicIndex}`;
      const series = seriesByKey.get(key) ?? new Map<number, number>();
      series.set(year, (series.get(year) ?? 0) + count);
      seriesByKey.set(key, series);
    }

    const showTopicInName = topics.length > 1;
    const showCountryInName = hasCountries && (countries.length > 1 || topics.length <= 1);
    const built: Data[] = [];

    const orderedKeys = hasCountries
      ? countries.flatMap((country) => topics.map((topic) => `${countryIndexByName.get(country)}|${topicIndexByName.get(topic)}`))
      : topics.map((topic) => `${topicIndexByName.get(topic)}`);

    for (const key of orderedKeys) {
      const series = seriesByKey.get(key);
      if (!series) continue;
      const [first, second] = key.split("|").map(Number);
      const topicName = formatTopic(meta.topics[hasCountries ? second : first].name);
      const countryName = hasCountries ? meta.countries[first] : "";
      const nameParts = [
        showCountryInName ? countryName : "",
        showTopicInName || !hasCountries ? topicName : "",
      ].filter(Boolean);

      const years = [...series.keys()].sort((a, b) => a - b);
      built.push({
        type: "scatter",
        mode: "lines+markers",
        name: nameParts.join(" — ") || topicName,
        x: years,
        y: years.map((year) => {
          const value = series.get(year) ?? 0;
          return normalize ? Math.round((value / (yearTotals.get(year) ?? 1)) * 10000) / 100 : value;
        }),
        line: { shape: "spline" },
      });
    }

    const topicTitle = topics.map(formatTopic).join(", ");
    return {
      traces: built,
      title: `${topicTitle} — ${hasCountries ? countries.join(", ") : "global"}`,
      yLabel: normalize ? "% of yearly paragraphs" : "Paragraphs",
    };
  }, [meta, counts, topics, countries, normalize]);

  return (
    <Plot
      data={traces}
      layout={{
        title: { text: title },
        height: 500,
        xaxis: { title: { text: "Year" } },
        yaxis: { title: { text: yLabel } },
        legend: { orientation: "h", y: -0.2 },
      }}
    />
  );
}

export default function TrendsPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");
  const [topics, setTopics] = useUrlList("topics", [DEFAULT_TOPIC]);
  const [countries, setCountries] = useUrlList("countries", [DEFAULT_COUNTRY]);
  const [normalizeFlag, setNormalizeFlag] = useUrlState("pct", "0");

  return (
    <>
      <PageHeader
        title="Topic Trends Over Time"
        caption="How often each topic appears in UN speeches per year, globally or for a specific country."
      />
      {meta.data && counts.data ? (
        <>
          <Controls>
            <ChipToggleField
              label="Topic(s)"
              options={meta.data.topics.map((topic) => ({ value: topic.name, label: formatTopic(topic.name) }))}
              selected={topics}
              onChange={setTopics}
            />
            <MultiPickField
              label="Country(s) — leave empty for global"
              options={meta.data.countries.map((country) => ({ value: country, label: country }))}
              selected={countries}
              onChange={setCountries}
              placeholder="Type a country…"
            />
            <div className="flex items-end">
              <ToggleField
                label="Show as % of total paragraphs per year"
                checked={normalizeFlag === "1"}
                onChange={(checked) => setNormalizeFlag(checked ? "1" : "0")}
              />
            </div>
          </Controls>
          {topics.length === 0 ? (
            <p className="text-slate-600">Please select a topic to plot.</p>
          ) : (
            <TrendsChart
              meta={meta.data}
              counts={counts.data}
              topics={topics}
              countries={countries}
              normalize={normalizeFlag === "1"}
            />
          )}
        </>
      ) : (
        <Loading error={meta.error ?? counts.error} />
      )}
    </>
  );
}
