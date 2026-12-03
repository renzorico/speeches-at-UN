"use client";

import { useMemo } from "react";
import Plot from "@/components/Plot";
import { Controls, Loading, PageHeader, SelectField } from "@/components/ui";
import { type MentionedData, useJson } from "@/lib/data";
import { DEFAULT_TOPIC, formatTopic } from "@/lib/topics";
import { useUrlNumber, useUrlState } from "@/lib/useUrlState";

const TOP_COUNTRIES = 5;
const MAX_BUBBLE_PX = 50;
const NO_YEAR = 0;

function MentionedBody({ data }: { data: MentionedData }) {
  const [topicName, setTopicName] = useUrlState("topic", DEFAULT_TOPIC);
  const [pickedYear, setPickedYear] = useUrlNumber("year", NO_YEAR);

  const topicIndex = Math.max(0, data.topics.indexOf(topicName));
  const topic = data.topics[topicIndex];

  const { lineTraces, years, yearlyMentions } = useMemo(() => {
    const totalByCountry = new Map<number, number>();
    const byCountryYear = new Map<number, Map<number, number>>();
    const yearSet = new Set<number>();
    const perYear = new Map<number, Map<number, number>>();

    for (const [year, rowTopic, country, count] of data.rows) {
      if (rowTopic !== topicIndex) continue;
      yearSet.add(year);
      totalByCountry.set(country, (totalByCountry.get(country) ?? 0) + count);

      const yearMap = byCountryYear.get(country) ?? new Map<number, number>();
      yearMap.set(year, (yearMap.get(year) ?? 0) + count);
      byCountryYear.set(country, yearMap);

      const mentions = perYear.get(year) ?? new Map<number, number>();
      mentions.set(country, (mentions.get(country) ?? 0) + count);
      perYear.set(year, mentions);
    }

    const top = [...totalByCountry.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_COUNTRIES);
    const traces = top.map(([country]) => {
      const series = byCountryYear.get(country) ?? new Map<number, number>();
      const xs = [...series.keys()].sort((a, b) => a - b);
      return {
        type: "scatter" as const,
        mode: "lines+markers" as const,
        name: data.countries[country],
        x: xs,
        y: xs.map((year) => series.get(year) ?? 0),
        line: { shape: "spline" as const },
      };
    });
    return { lineTraces: traces, years: [...yearSet].sort((a, b) => a - b), yearlyMentions: perYear };
  }, [data, topicIndex]);

  const selectedYear = years.includes(pickedYear) ? pickedYear : years[years.length - 1];

  const bubbles = useMemo(() => {
    const mentions = yearlyMentions.get(selectedYear) ?? new Map<number, number>();
    const entries = [...mentions.entries()].filter(([country]) => data.iso3[country] !== null);
    return {
      locations: entries.map(([country]) => data.iso3[country] as string),
      names: entries.map(([country]) => data.countries[country]),
      counts: entries.map(([, count]) => count),
    };
  }, [data, yearlyMentions, selectedYear]);

  const maxCount = Math.max(1, ...bubbles.counts);

  return (
    <>
      <Controls>
        <SelectField
          label="Select topic"
          value={topic}
          options={data.topics.map((name) => ({ value: name, label: formatTopic(name) }))}
          onChange={(next) => {
            setTopicName(next);
            setPickedYear(NO_YEAR);
          }}
        />
      </Controls>

      <Plot
        data={lineTraces}
        layout={{
          title: { text: `Top ${TOP_COUNTRIES} most mentioned countries — ${formatTopic(topic)}` },
          height: 400,
          xaxis: { title: { text: "Year" } },
          yaxis: { title: { text: "Mentions" } },
          legend: { orientation: "h", y: -0.25 },
        }}
        onClick={(event) => {
          const clicked = Number(event.points[0]?.x);
          if (Number.isFinite(clicked)) setPickedYear(clicked);
        }}
      />
      <p className="mb-8 text-sm text-slate-500">Click a point on the chart to update the map for that year.</p>

      <h2 className="mb-2 text-xl font-semibold">
        Most mentioned countries in {selectedYear} — {formatTopic(topic)}
      </h2>
      {bubbles.locations.length === 0 ? (
        <p className="text-slate-600">No country mentions recorded for this year and topic.</p>
      ) : (
        <Plot
          data={[
            {
              type: "scattergeo",
              mode: "markers",
              locations: bubbles.locations,
              locationmode: "ISO-3",
              text: bubbles.names,
              hovertemplate: "%{text}: %{marker.color} mentions<extra></extra>",
              marker: {
                size: bubbles.counts,
                sizemode: "area",
                sizeref: (2 * maxCount) / MAX_BUBBLE_PX ** 2,
                sizemin: 3,
                color: bubbles.counts,
                colorscale: "Reds",
                line: { color: "#ffffff", width: 0.5 },
              },
            },
          ]}
          layout={{
            height: 450,
            margin: { l: 0, r: 0, t: 0, b: 0 },
            geo: {
              projection: { type: "natural earth" },
              showland: true,
              landcolor: "#f0f0f0",
              showocean: true,
              oceancolor: "#d6eaf8",
              showcoastlines: true,
              coastlinecolor: "#aaaaaa",
              showframe: false,
            },
          }}
        />
      )}
    </>
  );
}

export default function MentionedPage() {
  const mentioned = useJson<MentionedData>("/data/mentioned.json");
  return (
    <>
      <PageHeader title="Countries Mentioned in Speeches" caption="Which countries were named in speeches, by topic and year." />
      {mentioned.data ? <MentionedBody data={mentioned.data} /> : <Loading error={mentioned.error} />}
    </>
  );
}
