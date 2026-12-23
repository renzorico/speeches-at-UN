"use client";

import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import TopicTags from "@/components/TopicTags";
import { Field, Loading, Workspace } from "@/components/ui";
import { type Land, type Meta, useJson, type WorldData } from "@/lib/data";
import { useSize } from "@/lib/hooks";
import { pageAt } from "@/lib/pages";
import { styleOf, TOPIC_ORDER, topicInSentence, topicVars } from "@/lib/palette";
import { useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/overview");
const EVERY_TOPIC = "";
const CONTINENTS = ["Europe", "Asia", "Africa", "North America", "South America", "Oceania"];
const SILENT = ".";
const FADED = "#e6e9ee";
const INK = "#15171c";
const NARROW = 700;
const TOP = 26;
const BOTTOM = 10;
const TICKS_WIDE = [1946, 1960, 1970, 1980, 1990, 2000, 2010, 2021];
const TICKS_NARROW = [1946, 1970, 1995, 2021];

interface Row {
  land: Land;
  continent: string;
}

interface Placed extends Row {
  top: number;
}

/** By continent, and inside it by the year a country first spoke. */
function sortRows(world: WorldData, meta: Meta): Row[] {
  const spoke = (land: Land) => [...land.topics].findIndex((code) => code !== SILENT);
  return CONTINENTS.flatMap((continent) =>
    world.lands
      .filter((land) => land.country !== null && meta.continents[land.country] === continent && spoke(land) !== -1)
      .sort((one, other) => spoke(one) - spoke(other) || one.name.localeCompare(other.name))
      .map((land) => ({ land, continent })),
  );
}

function Picture({ world, meta }: { world: WorldData; meta: Meta }) {
  const [frame, width, height] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [topic, setTopic] = useUrlState("topic", EVERY_TOPIC);
  const [read, setRead] = useState<{ row: Row; year: number; x: number; y: number } | null>(null);
  const narrow = width < NARROW;
  const left = narrow ? 12 : 118;
  const right = width - 12;
  const heading = narrow ? 24 : 8;
  const years = world.tally.length;
  const column = (right - left) / years;

  const { placed, rowHeight } = useMemo(() => {
    const rows = sortRows(world, meta);
    const each = (height - TOP - BOTTOM - CONTINENTS.length * heading) / rows.length;
    const spots = rows.map((row, index): Placed => {
      const headings = (CONTINENTS.indexOf(row.continent) + 1) * heading;
      return { ...row, top: TOP + headings + index * each };
    });
    return { placed: spots, rowHeight: each };
  }, [world, meta, heading, height]);

  const topicOf = (land: Land, year: number): string | null => {
    const code = land.topics[year] ?? SILENT;
    return code === SILENT ? null : world.topics[code.charCodeAt(0) - "a".charCodeAt(0)];
  };

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || width === 0 || height === 0) return;
    let cancelled = false;
    const font = `700 13px ${getComputedStyle(element).fontFamily}`;

    function draw() {
      if (!element || !context || cancelled) return;
      const ratio = window.devicePixelRatio;
      element.width = width * ratio;
      element.height = height * ratio;
      context.scale(ratio, ratio);
      context.font = font;
      context.textBaseline = "top";
      context.fillStyle = INK;
      for (const tick of narrow ? TICKS_NARROW : TICKS_WIDE) {
        const at = tick - world.firstYear;
        context.textAlign = at === 0 ? "left" : at === years - 1 ? "right" : "center";
        const x = at === 0 ? left : at === years - 1 ? right : left + (at + 0.5) * column;
        context.fillText(String(tick), x, 8);
      }
      context.textAlign = "left";
      placed.forEach(({ land, continent, top }, index) => {
        if (placed[index - 1]?.continent !== continent) {
          context.fillStyle = INK;
          context.fillText(continent, 12, narrow ? top - 17 : top - 1);
        }
        for (let year = 0; year < years; year += 1) {
          const code = land.topics[year] ?? SILENT;
          if (code === SILENT) continue;
          const own = world.topics[code.charCodeAt(0) - "a".charCodeAt(0)];
          context.fillStyle = topic === EVERY_TOPIC || own === topic ? styleOf(own).colour : FADED;
          context.fillRect(left + year * column, top, column - (narrow ? 0.4 : 1), rowHeight - 0.5);
        }
      });
    }
    document.fonts.load(font).finally(draw);
    return () => {
      cancelled = true;
    };
  }, [placed, world, width, height, left, right, column, years, rowHeight, narrow, topic]);

  function handlePointer(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const year = Math.floor((event.clientX - box.left - left) / column);
    const y = event.clientY - box.top;
    const row = placed.find(({ top }) => y >= top && y < top + rowHeight);
    setRead(row && topicOf(row.land, year) ? { row, year, x: event.clientX - box.left, y } : null);
  }

  const readTopic = read && topicOf(read.row.land, read.year);
  const chosen = topic === EVERY_TOPIC ? null : world.topics.indexOf(topic);
  const peak = chosen === null ? 0 : Math.max(...world.tally.map((counts) => counts[chosen]));
  const peakYear = chosen === null ? 0 : world.tally.findIndex((counts) => counts[chosen] === peak) + world.firstYear;

  return (
    <div className="work--tall">
      <Workspace
        page={PAGE}
        style={topic === EVERY_TOPIC ? undefined : topicVars(topic)}
        controls={
          <>
            <Field label="Choose a topic to see it spread">
              <TopicTags
                topics={TOPIC_ORDER.filter((name) => world.tally.some((counts) => counts[world.topics.indexOf(name)] > 0))}
                active={topic === EVERY_TOPIC ? [] : [topic]}
                onToggle={(name) => setTopic(name === topic ? EVERY_TOPIC : name)}
              />
            </Field>
            {chosen === null ? null : (
              <p className="finding" aria-live="polite">
                Peak: {peakYear}, main topic of {peak} {peak === 1 ? "country" : "countries"}
              </p>
            )}
            <p className="note">
              Each square is a country in a year. An empty one did not speak. Talk about the UN itself is left out.
            </p>
          </>
        }
      >
        <div className="view">
          <div className="picture" ref={frame}>
            <canvas
              ref={canvas}
              role="img"
              aria-label={`The main topic of ${placed.length} countries in each year from ${world.firstYear} to ${world.firstYear + years - 1}, as coloured squares.`}
              onPointerMove={handlePointer}
              onPointerDown={handlePointer}
              onPointerLeave={() => setRead(null)}
            />
            {read && readTopic ? (
              <p
                className="tip"
                style={{ left: read.x, top: read.y }}
                data-left={read.x > width * 0.6 || undefined}
              >
                {read.row.land.name}, {world.firstYear + read.year}: {topicInSentence(readTopic)}
              </p>
            ) : null}
          </div>
        </div>
      </Workspace>
    </div>
  );
}

export default function OverviewPage() {
  const world = useJson<WorldData>("/data/world.json");
  const meta = useJson<Meta>("/data/meta.json");
  return world.data && meta.data ? (
    <Picture world={world.data} meta={meta.data} />
  ) : (
    <Loading page={PAGE} error={world.error ?? meta.error} />
  );
}
