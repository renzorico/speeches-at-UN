"use client";

import { useState } from "react";
import { useSize } from "@/lib/hooks";
import { styleOf } from "@/lib/palette";

export interface RibbonPeriod {
  label: string;
  /** Size per topic, in the order of `topics`. All zero when nothing was said. */
  values: number[];
}

interface RibbonsProps {
  topics: string[];
  periods: RibbonPeriod[];
  /** Name of the speakers, when there are several charts. */
  title?: string;
  /** Total height of the tallest period, so that charts can be compared. */
  tallest: number;
  chosen: string[];
  onToggle: (topic: string) => void;
  format: (value: number) => string;
}

const SIDE = 12;
const LABELS = 142;
const NARROW = 620;
const AXIS = 24;
const HEAD = 6;
const HEAD_TITLED = 22;
const GAP = 2;
/** The part of a period where its ribbon is flat. */
const FLAT = 0.42;
const LABEL_HEIGHT = 14;

interface Slab {
  top: number;
  height: number;
  value: number;
}

/** Every topic is a ribbon. In each period the largest is on top, so ribbons cross when topics overtake each other. */
export default function Ribbons({ topics, periods, title, tallest, chosen, onToggle, format }: RibbonsProps) {
  const [frame, width, height] = useSize<HTMLElement>();
  const [near, setNear] = useState<string | null>(null);
  const narrow = width < NARROW;
  const right = width - (narrow ? SIDE : LABELS);
  const slot = (right - SIDE) / periods.length;
  const head = title ? HEAD_TITLED : HEAD;
  const room = Math.max(0, height - AXIS - head - GAP * topics.length);
  const flat = slot * FLAT;

  const slabs = periods.map((period): (Slab | null)[] => {
    if (period.values.every((value) => value === 0)) return topics.map(() => null);
    const order = topics.map((_, index) => index).sort((one, other) => period.values[other] - period.values[one]);
    const result = new Array<Slab | null>(topics.length).fill(null);
    let top = head;
    for (const index of order) {
      const value = period.values[index];
      const tall = (value / tallest) * room;
      result[index] = { top, height: tall, value };
      top += tall + GAP;
    }
    return result;
  });

  const xOf = (at: number) => SIDE + at * slot + (slot - flat) / 2;

  /** One closed shape per run of periods with speeches. */
  function pathOf(topic: number): string {
    const runs: number[][] = [];
    slabs.forEach((period, at) => {
      if (!period[topic]) return;
      const run = runs.at(-1);
      if (run && run.at(-1) === at - 1) run.push(at);
      else runs.push([at]);
    });
    return runs
      .map((run) => {
        const edge = (order: number[], yOf: (slab: Slab) => number, forward: boolean) =>
          order.map((at, position) => {
            const y = yOf(slabs[at][topic] as Slab).toFixed(1);
            const [enter, leave] = forward ? [xOf(at), xOf(at) + flat] : [xOf(at) + flat, xOf(at)];
            if (position === 0) return `${enter.toFixed(1)},${y}L${leave.toFixed(1)},${y}`;
            const before = order[position - 1];
            const from = forward ? xOf(before) + flat : xOf(before);
            const beforeY = yOf(slabs[before][topic] as Slab).toFixed(1);
            const middle = ((from + enter) / 2).toFixed(1);
            return `C${middle},${beforeY} ${middle},${y} ${enter.toFixed(1)},${y}L${leave.toFixed(1)},${y}`;
          });
        const top = edge(run, (slab) => slab.top, true).join("");
        const bottom = edge([...run].reverse(), (slab) => slab.top + slab.height, false).join("");
        return `M${top}L${bottom}Z`;
      })
      .join("");
  }

  const lit = (topic: string) => (near === null && chosen.length === 0) || near === topic || chosen.includes(topic);
  const marked = topics.filter((topic) => near === topic || chosen.includes(topic));
  const last = slabs.at(-1) ?? [];

  return (
    <figure ref={frame}>
      {title ? <figcaption>{title}</figcaption> : null}
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${title ? `${title}. ` : ""}Topics from ${periods[0].label} to ${periods[periods.length - 1].label}, the largest on top in each period.`}
          onPointerLeave={() => setNear(null)}
        >
          {topics.map((topic, index) => {
            const path = pathOf(index);
            return (
              <path
                key={topic}
                d={path}
                fill={styleOf(topic).colour}
                data-faded={!lit(topic) || undefined}
                onPointerEnter={() => setNear(topic)}
                onClick={() => onToggle(topic)}
              />
            );
          })}
          {marked.flatMap((topic) =>
            slabs.map((period, at) => {
              const slab = period[topics.indexOf(topic)];
              if (!slab || slab.value === 0 || (narrow && at % 2 === 1)) return null;
              const inside = slab.height >= LABEL_HEIGHT;
              return (
                <text
                  key={`${topic}${at}`}
                  className="ribbons__value"
                  x={xOf(at) + flat / 2}
                  y={inside ? slab.top + slab.height / 2 : slab.top - 2}
                  dy={inside ? "0.35em" : 0}
                  style={{ fill: inside ? styleOf(topic).ink : undefined }}
                >
                  {format(slab.value)}
                </text>
              );
            }),
          )}
          {narrow
            ? null
            : topics.map((topic, index) => {
                const slab = last[index];
                if (!slab || (slab.height < LABEL_HEIGHT && !marked.includes(topic))) return null;
                return (
                  <text key={topic} x={xOf(periods.length - 1) + flat + 8} y={slab.top + slab.height / 2} dy="0.35em" opacity={lit(topic) ? 1 : 0.3}>
                    {styleOf(topic).label}
                  </text>
                );
              })}
          {periods.map((period, at) =>
            narrow && at % 3 !== 0 ? null : (
              <text key={period.label} className="ribbons__period" x={xOf(at) + flat / 2} y={height - 7}>
                {period.label}
              </text>
            ),
          )}
        </svg>
      ) : null}
    </figure>
  );
}
