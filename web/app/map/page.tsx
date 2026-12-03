"use client";

import { useMemo } from "react";
import Plot from "@/components/Plot";
import { Controls, Loading, PageHeader, SelectField, YearRangeField } from "@/components/ui";
import { type CountsData, type Meta, useJson } from "@/lib/data";
import { DEFAULT_TOPIC, formatTopic } from "@/lib/topics";
import { useUrlNumber, useUrlState } from "@/lib/useUrlState";

const DEFAULT_YEAR_START = 2015;
const DEFAULT_YEAR_END = 2021;

function MapBody({ meta, counts }: { meta: Meta; counts: CountsData }) {
  const [yearStart, setYearStart] = useUrlNumber("year_start", DEFAULT_YEAR_START);
  const [yearEnd, setYearEnd] = useUrlNumber("year_end", DEFAULT_YEAR_END);
  const [topicName, setTopicName] = useUrlState("topic", DEFAULT_TOPIC);

  const topicIndex = Math.max(0, meta.topics.findIndex((topic) => topic.name === topicName));
  const topic = meta.topics[topicIndex].name;

  const countries = useMemo(() => {
    const totals = new Map<number, number>();
    for (const [year, countryIndex, rowTopic, count] of counts.rows) {
      if (rowTopic !== topicIndex || year < yearStart || year > yearEnd) continue;
      totals.set(countryIndex, (totals.get(countryIndex) ?? 0) + count);
    }
    const entries = [...totals.entries()];
    return {
      iso: entries.map(([index]) => meta.iso[index]),
      names: entries.map(([index]) => meta.countries[index]),
      counts: entries.map(([, count]) => count),
    };
  }, [meta, counts, topicIndex, yearStart, yearEnd]);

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
        <SelectField
          label="Select topic"
          value={topic}
          options={meta.topics.map((item) => ({ value: item.name, label: formatTopic(item.name) }))}
          onChange={setTopicName}
        />
      </Controls>

      <h2 className="mb-1 text-xl font-semibold">
        Countries focused on {formatTopic(topic)} — {yearStart}–{yearEnd}
      </h2>
      <p className="mb-4 text-sm text-slate-500">
        Colour intensity shows the number of paragraphs classified under this topic. Hover over a country to see the
        count.
      </p>
      {countries.counts.length === 0 ? (
        <p className="text-slate-600">No paragraphs on this topic in the selected years.</p>
      ) : (
        <Plot
          data={[
            {
              type: "choropleth",
              locations: countries.iso,
              locationmode: "ISO-3",
              z: countries.counts,
              text: countries.names,
              colorscale: "YlOrRd",
              marker: { line: { color: "#ffffff", width: 0.5 } },
              colorbar: { title: { text: "Paragraphs" } },
              hovertemplate: "%{text}: %{z} paragraphs<extra></extra>",
            },
          ]}
          layout={{
            height: 520,
            margin: { l: 0, r: 0, t: 0, b: 0 },
            geo: {
              projection: { type: "natural earth" },
              showland: true,
              landcolor: "#d0d0d0",
              showocean: true,
              oceancolor: "#c9e8f5",
              showcoastlines: false,
              showframe: false,
            },
          }}
        />
      )}
    </>
  );
}

export default function MapPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");
  return (
    <>
      <PageHeader
        title="Speech Map"
        caption="Which countries focused on which topics, year by year. Colour intensity shows the number of paragraphs classified under the selected topic."
      />
      {meta.data && counts.data ? <MapBody meta={meta.data} counts={counts.data} /> : <Loading error={meta.error ?? counts.error} />}
    </>
  );
}
