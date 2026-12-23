"use client";

import { type PointerEvent, useMemo, useState } from "react";
import { useSize } from "@/lib/hooks";
import { inkOn } from "@/lib/palette";
import { evenOut, radiiFor, separate, type Spot } from "@/lib/spread";

export interface Bubble {
  id: string;
  name: string;
  /** Three letters, for a circle that is too small for the name. */
  code: string;
  /** Position in the projection, which has no units. */
  x: number;
  y: number;
  count: number;
  colour: string;
  faded?: boolean;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface BubblesProps {
  bubbles: Bubble[];
  label: string;
  /** The part of the projection to show. Without it, the circles are spread evenly over the room there is. */
  bounds?: Bounds;
  /** Lines drawn under the circles. Each ends at the circle with the same id. */
  trails?: { id: string; colour: string; points: Spot[] }[];
}

interface Placed extends Bubble {
  left: number;
  top: number;
  radius: number;
}

const NARROW = 700;
const PADDING = 48;
const GAP = 2;
/** The part of the room that the circles cover. */
const COVER = 0.52;
const COVER_WITH_TRAILS = 0.03;
const CORNER = { width: 156, height: 72 };
const CORNER_NARROW = { width: 112, height: 54 };
const RADII = { smallest: 13, largest: 46 };
const RADII_NARROW = { smallest: 8, largest: 32 };
const RADII_WITH_TRAILS = { smallest: 5, largest: 24 };
const NAME_SIZE = 12;
const LETTER_WIDTH = 0.6;
const SMALLEST_WITH_CODE = 10;
const LARGEST_CODE = 13;
/** How close the pointer has to be to a circle's edge to read it. */
const NEAR = 10;
const NEIGHBOURS = 3;

const nameFits = ({ name, radius }: Placed) => name.length * NAME_SIZE * LETTER_WIDTH < radius * 1.86;

/** The ones that spoke in the most similar words. This uses the projection, not the place on the screen. */
function nearestTo(bubble: Bubble, bubbles: Bubble[]): Bubble[] {
  const distance = (other: Bubble) => Math.hypot(other.x - bubble.x, other.y - bubble.y);
  return bubbles
    .filter((other) => other.id !== bubble.id)
    .sort((one, other) => distance(one) - distance(other))
    .slice(0, NEIGHBOURS);
}

export default function Bubbles({ bubbles, bounds, label, trails }: BubblesProps) {
  const [frame, width, height] = useSize<HTMLDivElement>();
  const [near, setNear] = useState<string | null>(null);

  const xOf = (x: number) =>
    bounds ? PADDING + ((x - bounds.minX) / (bounds.maxX - bounds.minX || 1)) * (width - PADDING * 2) : 0;
  const yOf = (y: number) =>
    bounds ? height - PADDING - ((y - bounds.minY) / (bounds.maxY - bounds.minY || 1)) * (height - PADDING * 2) : 0;

  const placed = useMemo((): Placed[] => {
    if (width === 0 || height === 0 || bubbles.length === 0) return [];
    const narrow = width < NARROW;
    const limits = bounds ? RADII_WITH_TRAILS : narrow ? RADII_NARROW : RADII;
    const radii = radiiFor(
      bubbles.map((bubble) => bubble.count),
      width * height,
      bounds ? COVER_WITH_TRAILS : COVER,
      limits.smallest,
      limits.largest,
    );
    const even = bounds
      ? bubbles.map(({ x, y }) => ({
          x: (x - bounds.minX) / (bounds.maxX - bounds.minX || 1),
          y: (y - bounds.minY) / (bounds.maxY - bounds.minY || 1),
        }))
      : evenOut(bubbles);
    const discs = even.map((spot, index) => ({
      x: PADDING + spot.x * (width - PADDING * 2),
      y: height - PADDING - spot.y * (height - PADDING * 2),
      radius: radii[index],
    }));
    const spots = separate(discs, { width, height, corner: narrow ? CORNER_NARROW : CORNER }, GAP);
    return bubbles.map((bubble, index) => ({
      ...bubble,
      left: spots[index].x,
      top: spots[index].y,
      radius: radii[index],
    }));
  }, [bubbles, bounds, width, height]);

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    let best: { id: string; distance: number } | null = null;
    for (const bubble of placed) {
      const distance = Math.hypot(bubble.left - x, bubble.top - y) - bubble.radius;
      if (distance < NEAR && (best === null || distance < best.distance)) best = { id: bubble.id, distance };
    }
    setNear(best?.id ?? null);
  }

  const read = placed.find((bubble) => bubble.id === near);
  const similar = read ? nearestTo(read, placed) : [];
  const isFaded = (bubble: Placed) =>
    read ? bubble !== read && !similar.some((other) => other.id === bubble.id) : bubble.faded;

  return (
    <div className="bubbles" ref={frame}>
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={() => setNear(null)}
        >
          <rect width={width} height={height} fill="transparent" />
          {trails?.map((trail) => {
            const end = placed.find((bubble) => bubble.id === trail.id);
            const points = trail.points.slice(0, -1).map((point) => `${xOf(point.x).toFixed(1)},${yOf(point.y).toFixed(1)}`);
            if (!end || points.length === 0) return null;
            return (
              <path
                key={trail.id}
                className="bubbles__trail"
                stroke={trail.colour}
                d={`M${[...points, `${end.left.toFixed(1)},${end.top.toFixed(1)}`].join("L")}`}
              />
            );
          })}
          {placed.map((bubble) => {
            const inside = !trails && nameFits(bubble);
            const roomy = bubble.radius >= SMALLEST_WITH_CODE;
            return (
              <g
                key={bubble.id}
                className="bubbles__bubble"
                data-near={bubble === read || undefined}
                data-faded={isFaded(bubble) || undefined}
                style={{ transform: `translate(${bubble.left}px, ${bubble.top}px)`, color: inkOn(bubble.colour) }}
              >
                <circle fill={bubble.colour} r={bubble.radius} />
                {inside || roomy ? (
                  <text
                    dy="0.35em"
                    style={{ fontSize: inside ? NAME_SIZE : Math.min(LARGEST_CODE, bubble.radius * 0.76) }}
                  >
                    {inside ? bubble.name : bubble.code}
                  </text>
                ) : null}
                {trails && !roomy ? (
                  <text className="bubbles__label" y={-bubble.radius - 5}>
                    {bubble.code}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      ) : null}
      {read ? (
        <p
          className="tip"
          style={{ left: read.left + read.radius * 0.6, top: read.top + read.radius * 0.6 }}
          data-left={read.left > width * 0.6 || undefined}
          data-up={read.top > height * 0.8 || undefined}
        >
          {read.name}, {read.count} {read.count === 1 ? "paragraph" : "paragraphs"}
          {similar.length > 0 ? <span>Closest: {similar.map((bubble) => bubble.name).join(", ")}</span> : null}
        </p>
      ) : null}
    </div>
  );
}
