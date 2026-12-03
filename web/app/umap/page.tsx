"use client";

import type { Data, Frame, Layout } from "plotly.js";
import { useMemo } from "react";
import Plot from "@/components/Plot";
import { Controls, Loading, PageHeader, SelectField } from "@/components/ui";
import { type UmapData, useJson } from "@/lib/data";
import { formatTopic } from "@/lib/topics";
import { useUrlNumber, useUrlState } from "@/lib/useUrlState";

const YEAR_MIN = 1946;
const YEAR_MAX = 2021;
const DEFAULT_YEAR = 2000;
const LABELED_COUNTRIES = 8;
const TRAJECTORY_COUNTRIES = 10;
const MISSING_YEAR_SIZE = 1;
const FRAME_MS = 700;
const TRANSITION_MS = 300;

const SET2 = ["#66c2a5", "#fc8d62", "#8da0cb", "#e78ac3", "#a6d854", "#ffd92f", "#e5c494", "#b3b3b3"];
const DARK24 = [
  "#2E91E5", "#E15F99", "#1CA71C", "#FB0D0D", "#DA16FF", "#222A2A", "#B68100", "#750D86", "#EB663B", "#511CFB",
];

const HIDDEN_AXIS = { showgrid: false, zeroline: false, showticklabels: false, title: { text: "" } };

interface Point {
  year: number;
  x: number;
  y: number;
  count: number;
}

/** Linear interpolation across missing years; ends take the nearest known value (matches the Streamlit app). */
function fillYears(points: Map<number, Point>, years: number[]): Point[] {
  const known = years.filter((year) => points.has(year));
  return years.map((year) => {
    const exact = points.get(year);
    if (exact) return exact;

    const before = [...known].reverse().find((candidate) => candidate < year);
    const after = known.find((candidate) => candidate > year);
    const low = before !== undefined ? points.get(before) : undefined;
    const high = after !== undefined ? points.get(after) : undefined;

    let x: number;
    let y: number;
    if (low && high && before !== undefined && after !== undefined) {
      const ratio = (year - before) / (after - before);
      x = low.x + (high.x - low.x) * ratio;
      y = low.y + (high.y - low.y) * ratio;
    } else {
      const edge = (low ?? high) as Point;
      x = edge.x;
      y = edge.y;
    }
    return { year, x, y, count: MISSING_YEAR_SIZE };
  });
}

function UmapBody({ data }: { data: UmapData }) {
  const [topicName, setTopicName] = useUrlState("topic", data.topics[0]);
  const [year, setYear] = useUrlNumber("year", DEFAULT_YEAR);
  const topicIndex = Math.max(0, data.topics.indexOf(topicName));
  const topic = data.topics[topicIndex];
  const clampedYear = Math.min(YEAR_MAX, Math.max(YEAR_MIN, year));

  const yearTraces = useMemo(() => {
    const rows = data.rows.filter((row) => row[0] === clampedYear && row[2] === topicIndex);
    const labeled = new Set(
      [...rows].sort((a, b) => b[3] - a[3]).slice(0, LABELED_COUNTRIES).map((row) => row[1]),
    );
    const traces: Data[] = data.continents.map((continent, continentIndex) => {
      const group = rows.filter((row) => row[6] === continentIndex);
      return {
        type: "scatter",
        mode: "text+markers",
        name: continent,
        x: group.map((row) => row[4]),
        y: group.map((row) => row[5]),
        text: group.map((row) => (labeled.has(row[1]) ? data.countries[row[1]] : "")),
        hovertext: group.map((row) => `${data.countries[row[1]]} (${row[3]} paragraphs)`),
        hoverinfo: "text",
        textposition: "top center",
        textfont: { size: 10 },
        marker: {
          size: group.map((row) => row[3]),
          sizemode: "area",
          sizeref: (2 * Math.max(1, ...rows.map((row) => row[3]))) / 40 ** 2,
          sizemin: 4,
          color: SET2[continentIndex % SET2.length],
        },
      } satisfies Data;
    });
    return { traces, rowCount: rows.length };
  }, [data, clampedYear, topicIndex]);

  const trajectory = useMemo(() => {
    const topicRows = data.rows.filter((row) => row[2] === topicIndex && row[3] > 0);
    const totals = new Map<number, number>();
    for (const row of topicRows) totals.set(row[1], (totals.get(row[1]) ?? 0) + row[3]);
    const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, TRAJECTORY_COUNTRIES).map(([c]) => c);
    const years = [...new Set(topicRows.map((row) => row[0]))].sort((a, b) => a - b);
    if (top.length === 0 || years.length === 0) return null;

    const filled = top.map((country) => {
      const points = new Map<number, Point>();
      for (const row of topicRows) {
        if (row[1] === country) points.set(row[0], { year: row[0], x: row[4], y: row[5], count: row[3] });
      }
      return fillYears(points, years);
    });

    const allPoints = filled.flat();
    const xs = allPoints.map((p) => p.x);
    const ys = allPoints.map((p) => p.y);
    const xPad = (Math.max(...xs) - Math.min(...xs)) * 0.08;
    const yPad = (Math.max(...ys) - Math.min(...ys)) * 0.08;
    const maxCount = Math.max(...allPoints.map((p) => p.count));

    const traceFor = (yearIndex: number): Data[] =>
      filled.map((series, index) => {
        const point = series[yearIndex];
        return {
          type: "scatter",
          mode: "text+markers",
          name: data.countries[top[index]],
          x: [point.x],
          y: [point.y],
          text: [data.countries[top[index]]],
          hovertext: [`${data.countries[top[index]]} (${point.count})`],
          hoverinfo: "text",
          textposition: "middle center",
          textfont: { size: 9, color: "white" },
          marker: {
            size: [point.count],
            sizemode: "area",
            sizeref: (2 * maxCount) / 50 ** 2,
            sizemin: 6,
            color: DARK24[index % DARK24.length],
          },
        } satisfies Data;
      });

    const frames: Partial<Frame>[] = years.map((frameYear, yearIndex) => ({
      name: String(frameYear),
      data: traceFor(yearIndex),
    }));

    const layout: Partial<Layout> = {
      title: { text: `${formatTopic(topic)} — top ${TRAJECTORY_COUNTRIES} countries, ${years[0]}–${years[years.length - 1]}` },
      height: 620,
      margin: { l: 0, r: 0, t: 40, b: 0 },
      xaxis: { ...HIDDEN_AXIS, range: [Math.min(...xs) - xPad, Math.max(...xs) + xPad] },
      yaxis: { ...HIDDEN_AXIS, range: [Math.min(...ys) - yPad, Math.max(...ys) + yPad] },
      updatemenus: [
        {
          type: "buttons",
          showactive: false,
          x: 0,
          y: -0.02,
          yanchor: "top",
          buttons: [
            {
              label: "▶ Play",
              method: "animate",
              args: [null, { fromcurrent: true, frame: { duration: FRAME_MS, redraw: true }, transition: { duration: TRANSITION_MS } }],
            },
            {
              label: "❚❚ Pause",
              method: "animate",
              args: [[null], { mode: "immediate", frame: { duration: 0, redraw: false }, transition: { duration: 0 } }],
            },
          ],
        },
      ],
      sliders: [
        {
          currentvalue: { prefix: "Year: " },
          pad: { t: 40 },
          steps: years.map((frameYear) => ({
            label: String(frameYear),
            method: "animate",
            args: [[String(frameYear)], { mode: "immediate", frame: { duration: TRANSITION_MS, redraw: true }, transition: { duration: TRANSITION_MS } }],
          })),
        },
      ],
    };

    return { initial: traceFor(0), frames, layout };
  }, [data, topicIndex, topic]);

  return (
    <>
      <Controls>
        <SelectField
          label="Topic"
          value={topic}
          options={data.topics.map((name) => ({ value: name, label: formatTopic(name) }))}
          onChange={setTopicName}
        />
        <div className="sm:col-span-2">
          <label htmlFor="umap-year" className="mb-1 block text-sm font-medium text-slate-700">
            Year: {clampedYear}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => setYear(Math.max(YEAR_MIN, clampedYear - 1))}
              className="rounded-md border border-slate-300 px-3 py-1 hover:border-un-blue"
            >
              ◀
            </button>
            <input
              id="umap-year"
              type="range"
              min={YEAR_MIN}
              max={YEAR_MAX}
              value={clampedYear}
              onChange={(event) => setYear(Number(event.target.value))}
              className="flex-1 accent-un-blue"
            />
            <button
              type="button"
              aria-label="Next year"
              onClick={() => setYear(Math.min(YEAR_MAX, clampedYear + 1))}
              className="rounded-md border border-slate-300 px-3 py-1 hover:border-un-blue"
            >
              ▶
            </button>
          </div>
        </div>
      </Controls>

      {yearTraces.rowCount < 5 ? (
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Only {yearTraces.rowCount} {yearTraces.rowCount === 1 ? "country" : "countries"} discussed this topic in{" "}
          {clampedYear}. This is expected for niche topics or early years — try a different year or topic.
        </p>
      ) : null}
      <Plot
        data={yearTraces.traces}
        layout={{
          title: { text: `${formatTopic(topic)} — ${clampedYear}` },
          height: 580,
          margin: { l: 0, r: 0, t: 40, b: 0 },
          xaxis: HIDDEN_AXIS,
          yaxis: HIDDEN_AXIS,
        }}
      />

      <h2 className="mb-2 mt-10 text-xl font-semibold">Topic trajectory over time</h2>
      <p className="mb-4 max-w-3xl text-sm text-slate-600">
        The {TRAJECTORY_COUNTRIES} countries with the most speeches on this topic across all years, animated over time.
        Bubble size = paragraphs that year (small = few speeches that year). Countries close together used similar
        language. Press Play to animate.
      </p>
      {trajectory ? (
        <Plot key={topic} data={trajectory.initial} frames={trajectory.frames} layout={trajectory.layout} />
      ) : (
        <p className="text-slate-600">No data for this topic.</p>
      )}
    </>
  );
}

export default function UmapPage() {
  const umap = useJson<UmapData>("/data/umap.json");
  return (
    <>
      <PageHeader
        title="Speech Similarity Map"
        caption={
          <>
            Each bubble is one country&apos;s speeches on the selected topic in a given year.{" "}
            <strong>The axes have no fixed meaning</strong> — positions are computed by UMAP, which groups countries by
            how similar their language is. <strong>Distance is what matters</strong>: countries close together spoke
            about the topic in a very similar way. Bubbles are labelled for the {LABELED_COUNTRIES} most active
            speakers.
          </>
        }
      />
      {umap.data ? <UmapBody data={umap.data} /> : <Loading error={umap.error} />}
    </>
  );
}
