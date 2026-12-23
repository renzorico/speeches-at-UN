"use client";

import { type CSSProperties, memo, useState } from "react";
import Timeline from "@/components/Timeline";
import { type Land, useJson, type WorldData } from "@/lib/data";
import { usePlayer } from "@/lib/hooks";
import { styleOf, TOPIC_ORDER } from "@/lib/palette";
import css from "./home.module.css";

const YEAR_MS = 620;
const SHOWN_BARS = 7;
const EVENT_LASTS = 3;
const DOT_RADIUS = 13;
const SILENT = "#dde2e9";

/** What was happening when the speakers took the floor. */
const EVENTS: Record<number, string> = {
  1946: "The first debate, one year after the Second World War.",
  1950: "War in Korea.",
  1956: "Soviet tanks in Hungary, war over Suez.",
  1960: "Seventeen countries join in one year. Sixteen are African.",
  1967: "The Six-Day War, three months earlier.",
  1973: "A coup in Chile, and war in the Middle East.",
  1984: "The Cold War divides the hall.",
  1990: "Iraq has invaded Kuwait.",
  1994: "Genocide in Rwanda, war in Bosnia.",
  2001: "The attacks of 11 September, two months earlier.",
  2003: "The United States has invaded Iraq.",
  2007: "Climate comes first, for the first time.",
  2014: "War in Syria, Iraq and Ukraine.",
  2019: "Climate is back on top.",
  2020: "The pandemic. Leaders speak by video.",
};

function eventAt(year: number): string {
  for (let at = year; at > year - EVENT_LASTS; at -= 1) if (EVENTS[at]) return EVENTS[at];
  return "";
}

const topicOf = (land: Land, year: number, topics: string[]): string | null => {
  const code = land.topics[year] ?? ".";
  return code === "." ? null : topics[code.charCodeAt(0) - "a".charCodeAt(0)];
};

/** Every year as a column, stacked by the share of countries that put each topic first. */
const Columns = memo(function Columns({ data }: { data: WorldData }) {
  return data.tally.map((counts, at) => {
    const total = counts.reduce((sum, count) => sum + count, 0);
    let top = 100;
    return TOPIC_ORDER.map((topic) => {
      const height = ((counts[data.topics.indexOf(topic)] ?? 0) / total) * 100;
      top -= height;
      return height > 0 ? (
        <rect key={`${at}${topic}`} x={at} y={top} width={0.88} height={height} fill={styleOf(topic).colour} />
      ) : null;
    });
  });
});

function RaceBody({ data }: { data: WorldData }) {
  const [land, setLand] = useState<Land | null>(null);
  const { at: year, running, pick, toggle } = usePlayer(data.tally.length, YEAR_MS, { held: land !== null });

  const counts = data.tally[year];
  const spoke = counts.reduce((sum, count) => sum + count, 0);
  const ranked = data.topics
    .map((topic, index) => ({ topic, count: counts[index] }))
    .sort((one, other) => other.count - one.count || TOPIC_ORDER.indexOf(one.topic) - TOPIC_ORDER.indexOf(other.topic));
  const place = new Map(ranked.map((item, index) => [item.topic, index]));
  const leader = styleOf(ranked[0].topic);
  const landTopic = land && topicOf(land, year, data.topics);

  return (
    <>
      <div className={css.globe} style={{ "--lead": leader.colour } as CSSProperties}>
        <svg
          viewBox="-1010 -1010 2020 2020"
          role="img"
          aria-label={`World map, ${data.firstYear + year}. Each country has the colour of its main topic.`}
        >
          <circle className={css.sea} r={1005} />
          {data.lands.map((item) => {
            const topic = topicOf(item, year, data.topics);
            const shared = {
              fill: topic ? styleOf(topic).colour : SILENT,
              onPointerEnter: () => setLand(item),
              onPointerLeave: () => setLand(null),
            };
            return item.outline ? (
              <path key={item.name} d={item.outline} {...shared} />
            ) : (
              <circle key={item.name} cx={item.centre[0]} cy={item.centre[1]} r={DOT_RADIUS} {...shared} />
            );
          })}
        </svg>
        <p className={css.landName} aria-live="polite">
          {land ? (
            <span>
              {land.name}: {landTopic ? styleOf(landTopic).label.toLowerCase().replace("the un", "the UN") : "no speech"}
            </span>
          ) : null}
        </p>
      </div>

      <div className={css.board}>
        <div className={css.when}>
          <strong>{data.firstYear + year}</strong>
          <p>{eventAt(data.firstYear + year)}</p>
        </div>
        <ol className={css.bars} aria-label="Main topics, by number of countries">
          {data.topics.map((topic, index) => {
            const position = place.get(topic) ?? 0;
            const style = styleOf(topic);
            return (
              <li
                key={topic}
                data-out={position >= SHOWN_BARS || counts[index] === 0 || undefined}
                style={
                  {
                    "--place": Math.min(position, SHOWN_BARS),
                    "--share": counts[index] / ranked[0].count,
                    "--c": style.colour,
                  } as CSSProperties
                }
              >
                <span>{style.label}</span>
                <i />
                <b>{counts[index]}</b>
              </li>
            );
          })}
        </ol>
        <p className={css.unit}>
          Number of countries, out of {spoke}. Polite formulas and talk about the UN itself are left out.
        </p>
      </div>

      <div className={css.controls}>
        <Timeline
          firstYear={data.firstYear}
          length={data.tally.length}
          at={year}
          running={running}
          onPick={pick}
          onToggle={toggle}
        >
          <Columns data={data} />
          <rect className={css.ahead} x={year + 0.94} width={data.tally.length} height={100} />
        </Timeline>
      </div>
    </>
  );
}

/** Which topic leads the debate, year by year. The colour of the leader fills the page behind the map. */
export default function Race() {
  const world = useJson<WorldData>("/data/world.json");
  return world.data ? (
    <RaceBody data={world.data} />
  ) : (
    <p className={css.waiting} role="status">
      {world.error ?? "Loading 76 years…"}
    </p>
  );
}
