"use client";

import { useMemo } from "react";
import Plot from "@/components/Plot";
import { Controls, Loading, MultiPickField, PageHeader, SelectField, YearRangeField } from "@/components/ui";
import { type CountsData, type Meta, useJson } from "@/lib/data";
import { DEFAULT_TOPIC, formatTopic } from "@/lib/topics";
import { useUrlList, useUrlNumber, useUrlState } from "@/lib/useUrlState";

function HistogramBody({ meta, counts }: { meta: Meta; counts: CountsData }) {
  const [yearStart, setYearStart] = useUrlNumber("from", meta.yearMin);
  const [yearEnd, setYearEnd] = useUrlNumber("to", meta.yearMax);
  const [countries, setCountries] = useUrlList("countries", []);
  const [topicName, setTopicName] = useUrlState("topic", DEFAULT_TOPIC);

  const sortedTopics = useMemo(() => {
    const countryIndices = new Set(countries.map((name) => meta.countries.indexOf(name)));
    const totals = new Array<number>(meta.topics.length).fill(0);
    for (const [year, countryIndex, topicIndex, count] of counts.rows) {
      if (year < yearStart || year > yearEnd) continue;
      if (countryIndices.size > 0 && !countryIndices.has(countryIndex)) continue;
      totals[topicIndex] += count;
    }
    return meta.topics
      .map((topic, index) => ({ label: formatTopic(topic.name), total: totals[index] }))
      .sort((a, b) => a.total - b.total);
  }, [meta, counts, yearStart, yearEnd, countries]);

  const selectedTopic = meta.topics.find((topic) => topic.name === topicName) ?? meta.topics[0];

  return (
    <>
      <Controls>
        <YearRangeField
          label="Year range"
          min={meta.yearMin}
          max={meta.yearMax}
          value={[yearStart, yearEnd]}
          onChange={([start, end]) => {
            setYearStart(start);
            setYearEnd(end);
          }}
        />
        <MultiPickField
          label="Filter by country"
          options={meta.countries.map((country) => ({ value: country, label: country }))}
          selected={countries}
          onChange={setCountries}
          placeholder="Type a country…"
        />
      </Controls>
      <Plot
        data={[
          {
            type: "bar",
            orientation: "h",
            x: sortedTopics.map((topic) => topic.total),
            y: sortedTopics.map((topic) => topic.label),
            marker: { color: sortedTopics.map((topic) => topic.total), colorscale: "Blues", reversescale: true },
            hovertemplate: "%{y}: %{x:,} paragraphs<extra></extra>",
          },
        ]}
        layout={{
          height: 500,
          margin: { l: 240, r: 20, t: 20, b: 40 },
          xaxis: { title: { text: "Paragraphs" } },
        }}
      />

      <section className="mt-8 max-w-3xl">
        <SelectField
          label="Select a topic"
          value={selectedTopic.name}
          options={meta.topics.map((topic) => ({ value: topic.name, label: formatTopic(topic.name) }))}
          onChange={setTopicName}
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-[200px_1fr]">
          <div className="rounded-lg border border-slate-200 p-4">
            <div className="text-sm text-slate-500">Paragraphs in topic</div>
            <div className="text-2xl font-semibold">{selectedTopic.count.toLocaleString("en-US")}</div>
          </div>
          <div>
            <div className="mb-2 font-medium">Top keywords</div>
            <ul className="flex flex-wrap gap-2">
              {selectedTopic.words.map((word) => (
                <li key={word} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900">
                  {word}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}

export default function HistogramPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");

  return (
    <>
      <PageHeader
        title="Topic Histogram"
        caption="Total paragraphs classified under each topic across the selected years and countries."
      />
      {meta.data && counts.data ? <HistogramBody meta={meta.data} counts={counts.data} /> : <Loading error={meta.error ?? counts.error} />}
    </>
  );
}
