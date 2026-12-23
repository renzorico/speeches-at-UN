"use client";

import { useMemo, useState } from "react";
import Bubbles, { type Bounds, type Bubble } from "@/components/Bubbles";
import Timeline, { YearBars } from "@/components/Timeline";
import TopicTags from "@/components/TopicTags";
import { Field, Loading, Switch, Workspace } from "@/components/ui";
import { formatCountry, MISSING_CONTINENTS } from "@/lib/countries";
import { type Meta, type UmapData, useJson } from "@/lib/data";
import { usePlayer } from "@/lib/hooks";
import { pageAt } from "@/lib/pages";
import { DEFAULT_TOPIC, TOPIC_ORDER, topicVars } from "@/lib/palette";
import { useUrlNumber, useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/umap");
const YEARS = Array.from({ length: 76 }, (_, offset) => 1946 + offset);
const ALL_COUNTRIES = "all";
const TRAVEL = "top";
const DEFAULT_YEAR = 2000;
const TRAVELLERS = 10;
const TRAIL_YEARS = 8;
const MISSING_YEAR_COUNT = 1;
const FRAME_MS = 900;

/** In the order of UmapData.continents. */
const CONTINENT_COLOURS = ["#e3342a", "#ff8a1c", "#2a49b8", "#8748d8", "#0fa968", "#f56fb4", "#8b92a0"];
const TRAVEL_COLOURS = [...CONTINENT_COLOURS.slice(0, 6), "#15b5c6", "#95cb35", "#7c2a1c", "#15171c"];

interface Point {
  x: number;
  y: number;
  count: number;
}

/** Linear interpolation across missing years; the ends take the nearest known value. */
function fillYears(points: Map<number, Point>, years: number[]): Point[] {
  const known = years.filter((year) => points.has(year));
  return years.map((year) => {
    const exact = points.get(year);
    if (exact) return exact;
    const before = known.findLast((candidate) => candidate < year);
    const after = known.find((candidate) => candidate > year);
    const low = before === undefined ? undefined : points.get(before);
    const high = after === undefined ? undefined : points.get(after);
    if (low && high && before !== undefined && after !== undefined) {
      const ratio = (year - before) / (after - before);
      return {
        x: low.x + (high.x - low.x) * ratio,
        y: low.y + (high.y - low.y) * ratio,
        count: MISSING_YEAR_COUNT,
      };
    }
    const edge = (low ?? high) as Point;
    return { x: edge.x, y: edge.y, count: MISSING_YEAR_COUNT };
  });
}

function boundsOf(points: { x: number; y: number }[]): Bounds {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/** Every country that spoke about the topic in a year. */
function yearBubbles(data: UmapData, codes: Map<string, string>, topicIndex: number, year: number): (Bubble & { continent: number })[] {
  return data.rows
    .filter((row) => row[0] === year && row[2] === topicIndex)
    .map((row) => {
      const known = data.continents.indexOf(MISSING_CONTINENTS[data.countries[row[1]]] ?? "");
      return { row, continent: known === -1 ? row[6] : known };
    })
    .map(({ row, continent }) => ({
      id: data.countries[row[1]],
      name: formatCountry(data.countries[row[1]]),
      code: codes.get(data.countries[row[1]]) ?? "",
      count: row[3],
      x: row[4],
      y: row[5],
      continent,
      colour: CONTINENT_COLOURS[continent % CONTINENT_COLOURS.length],
    }));
}

function UmapBody({ data, meta }: { data: UmapData; meta: Meta }) {
  const [topicName, setTopicName] = useUrlState("topic", DEFAULT_TOPIC);
  const [urlYear, setUrlYear] = useUrlNumber("year", DEFAULT_YEAR);
  const [view, setView] = useUrlState("view", ALL_COUNTRIES);
  const [continent, setContinent] = useState<number | null>(null);
  const player = usePlayer(YEARS.length, FRAME_MS, {
    start: Math.min(YEARS.length - 1, Math.max(0, urlYear - YEARS[0])),
    autoplay: false,
  });
  const topicIndex = Math.max(0, data.topics.indexOf(topicName));
  const topic = data.topics[topicIndex];
  const year = YEARS[player.at];
  const travelling = view === TRAVEL;

  const { travellers, bounds, perYear } = useMemo(() => {
    const rows = data.rows.filter((row) => row[2] === topicIndex && row[3] > 0);
    const totals = new Map<number, number>();
    const amounts = new Array<number>(YEARS.length).fill(0);
    for (const row of rows) {
      totals.set(row[1], (totals.get(row[1]) ?? 0) + row[3]);
      amounts[row[0] - YEARS[0]] += 1;
    }
    const top = [...totals].sort((one, other) => other[1] - one[1]).slice(0, TRAVELLERS);
    const paths = top.map(([country], index) => ({
      name: data.countries[country],
      colour: TRAVEL_COLOURS[index],
      path: fillYears(
        new Map(rows.filter((row) => row[1] === country).map((row) => [row[0], { x: row[4], y: row[5], count: row[3] }])),
        YEARS,
      ),
    }));
    return {
      perYear: amounts,
      // The same frame for every year, so that a country that moves on the screen has really moved.
      bounds: boundsOf(paths.flatMap(({ path }) => path)),
      travellers: paths,
    };
  }, [data, topicIndex]);

  const codes = useMemo(() => new Map(meta.countries.map((name, index) => [name, meta.iso[index]])), [meta]);
  const everyone = useMemo(() => yearBubbles(data, codes, topicIndex, year), [data, codes, topicIndex, year]);
  const present = data.continents
    .map((name, index) => ({ name, index }))
    .filter(({ index }) => everyone.some((bubble) => bubble.continent === index));
  const shown = useMemo(() => {
    const picked = everyone.some((bubble) => bubble.continent === continent);
    return everyone.map((bubble) => ({ ...bubble, faded: picked && bubble.continent !== continent }));
  }, [everyone, continent]);

  return (
    <Workspace
      page={PAGE}
      style={topicVars(topic)}
      controls={
        <>
          <Field label="Show">
            <Switch
              label="Show"
              value={travelling ? TRAVEL : ALL_COUNTRIES}
              options={[
                { value: ALL_COUNTRIES, label: "Everyone" },
                { value: TRAVEL, label: "Top ten" },
              ]}
              onChange={setView}
            />
          </Field>
          <Field label="Topic">
            <TopicTags
              topics={TOPIC_ORDER.filter((name) => data.topics.includes(name))}
              active={[topic]}
              onToggle={setTopicName}
            />
          </Field>
        </>
      }
      read={
        <>
          <p className="finding">
            {everyone.length === 0
              ? `Nobody spoke about this in ${year}`
              : `${everyone.length} ${everyone.length === 1 ? "country" : "countries"} spoke about this in ${year}`}
          </p>
          {travelling ? (
            <>
              <p>The ten that spoke about it the most, and where they were in the eight years before.</p>
              <ul className="legend legend--read">
                {travellers.map(({ name, colour }) => (
                  <li key={name}>
                    <i style={{ background: colour }} aria-hidden="true" />
                    {formatCountry(name)}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Field label="Continents">
              <ul className="legend">
                {present.map(({ name, index }) => (
                  <li key={name}>
                    <button
                      type="button"
                      aria-pressed={continent === index}
                      onClick={() => setContinent(continent === index ? null : index)}
                    >
                      <i style={{ background: CONTINENT_COLOURS[index] }} aria-hidden="true" />
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            </Field>
          )}
          <p className="note">
            {travelling
              ? "UMAP places them from the language model’s vectors. Only distance matters, not up or down."
              : "Point at a country to see the three closest to it. UMAP places them from the language model’s vectors. Here they are moved apart so that none overlap."}
            {travelling ? " A tiny circle is a year with nothing on the topic, where the position is estimated." : ""}
          </p>
        </>
      }
    >
      <div className="view">
        <strong className="big-year">{year}</strong>
        <Bubbles
          bounds={travelling ? bounds : undefined}
          label={`Countries in ${year}, close together when they spoke in similar words.`}
          trails={
            travelling
              ? travellers.map(({ name, colour, path }) => ({
                  id: name,
                  colour,
                  points: path.slice(Math.max(0, player.at - TRAIL_YEARS), player.at + 1),
                }))
              : undefined
          }
          bubbles={
            travelling
              ? travellers.map(({ name, colour, path }) => ({
                  id: name,
                  name: formatCountry(name),
                  colour,
                  code: codes.get(name) ?? "",
                  ...path[player.at],
                }))
              : shown
          }
        />
      </div>
      <Timeline
        firstYear={YEARS[0]}
        length={YEARS.length}
        at={player.at}
        running={player.running}
        onToggle={player.toggle}
        onPick={(next) => {
          player.pick(next);
          setUrlYear(YEARS[next]);
        }}
      >
        <YearBars values={perYear} at={player.at} />
      </Timeline>
    </Workspace>
  );
}

export default function UmapPage() {
  const umap = useJson<UmapData>("/data/umap.json");
  const meta = useJson<Meta>("/data/meta.json");
  return umap.data && meta.data ? (
    <UmapBody data={umap.data} meta={meta.data} />
  ) : (
    <Loading page={PAGE} error={umap.error ?? meta.error} />
  );
}
