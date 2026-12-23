"use client";

import { type CSSProperties, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import TopicTags from "@/components/TopicTags";
import { formatCountry } from "@/lib/countries";
import { useReducedMotion, useSize } from "@/lib/hooks";
import type { ModelData, ModelPoint } from "@/lib/model";
import { styleOf, TOPIC_ORDER } from "@/lib/palette";
import css from "./home.module.css";

const GRID = 1000;
const SORT_MS = 2600;
const PILE_COLOUR = "#aeb6c2";
const FADED = "#e3e6eb";
const PADDING = 26;
const NARROW = 700;
const NEAR = 18;
const CELL = 90;
/** Keeps labels inside the frame, in pixels. */
const EDGE = 90;
/** Labels closer than this would overlap; the smaller group loses its label. */
const LABEL_SPACE = { x: 130, y: 55 };

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** The middle of the busiest part of a group, where its label belongs. */
function busiest(points: ModelPoint[]): { x: number; y: number } {
  const cells = new Map<string, ModelPoint[]>();
  for (const point of points) {
    const key = `${Math.floor(point[0] / CELL)},${Math.floor(point[1] / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), point]);
  }
  const crowd = [...cells.values()].reduce((best, cell) => (cell.length > best.length ? cell : best));
  const mean = (axis: 0 | 1) => crowd.reduce((sum, point) => sum + point[axis], 0) / crowd.length;
  return { x: mean(0), y: mean(1) };
}

/** Every dot is a paragraph. First a pile, then sorted by what it means. */
export default function Galaxy({ data }: { data: ModelData }) {
  const [frame, width] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const progress = useRef(0);
  const still = useReducedMotion();
  const [sorted, setSorted] = useState(false);
  const [only, setOnly] = useState<number | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const height = width < NARROW ? 520 : Math.round(Math.min(780, width * 0.56));

  const pile = useMemo(() => {
    const columns = Math.ceil(Math.sqrt(data.points.length * (width / Math.max(1, height))));
    const rows = Math.ceil(data.points.length / columns);
    return data.points.map((_, index) => [
      (((index % columns) + 0.5) / columns) * GRID,
      ((Math.floor(index / columns) + 0.5) / rows) * GRID,
    ]);
  }, [data, width, height]);

  const labels = useMemo(
    () => {
      const groups = data.topics
        .map((topic, index) => ({ topic, index, own: data.points.filter((point) => point[2] === index) }))
        .filter(({ own }) => own.length > 0)
        .sort((one, other) => other.own.length - one.own.length)
        .map(({ topic, index, own }) => ({ topic, index, ...busiest(own), clash: false }));
      groups.forEach((group, position) => {
        group.clash = groups
          .slice(0, position)
          .some(
            (other) =>
              !other.clash &&
              Math.abs(other.x - group.x) < LABEL_SPACE.x &&
              Math.abs(other.y - group.y) < LABEL_SPACE.y,
          );
      });
      return groups;
    },
    [data],
  );

  // Sort the pile the first time it is seen.
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSorted(true);
        observer.disconnect();
      },
      { threshold: 0.45 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || width === 0) return;
    const ratio = window.devicePixelRatio;
    element.width = width * ratio;
    element.height = height * ratio;
    const target = sorted ? 1 : 0;
    const from = progress.current;
    const start = performance.now();
    const radius = width < NARROW ? 1.7 : 2.7;
    let request = 0;

    function draw(now: number) {
      if (!context) return;
      const share = still ? 1 : Math.min(1, (now - start) / SORT_MS);
      progress.current = from + (target - from) * share;
      const at = ease(progress.current);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const [wide, tall] = [width - PADDING * 2, height - PADDING * 2];
      const order = only === null ? [null] : [false, true];
      for (const chosen of order) {
        data.points.forEach((point, index) => {
          if (chosen !== null && (point[2] === only) !== chosen) return;
          const x = pile[index][0] + (point[0] - pile[index][0]) * at;
          const y = pile[index][1] + (point[1] - pile[index][1]) * at;
          const colour = progress.current < 0.35 ? PILE_COLOUR : styleOf(data.topics[point[2]]).colour;
          context.fillStyle = chosen === false ? FADED : colour;
          context.beginPath();
          context.arc(PADDING + (x / GRID) * wide, PADDING + (1 - y / GRID) * tall, radius, 0, Math.PI * 2);
          context.fill();
        });
      }
      if (share < 1 && from !== target) request = requestAnimationFrame(draw);
    }
    request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, [data, pile, width, height, sorted, only, still]);

  function handlePointer(event: PointerEvent<HTMLCanvasElement>) {
    if (!sorted) return;
    const box = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    let best = NEAR;
    let found: number | null = null;
    data.points.forEach((point, index) => {
      if (only !== null && point[2] !== only) return;
      const distance = Math.hypot(
        PADDING + (point[0] / GRID) * (width - PADDING * 2) - x,
        PADDING + (1 - point[1] / GRID) * (height - PADDING * 2) - y,
      );
      if (distance < best) {
        best = distance;
        found = index;
      }
    });
    setNear(found);
  }

  const read = near === null ? null : data.points[near];
  const spot = (x: number, y: number) =>
    ({
      left: PADDING + (x / GRID) * (width - PADDING * 2),
      top: PADDING + (1 - y / GRID) * (height - PADDING * 2),
    });

  return (
    <div className={css.galaxy}>
      <div className="topics--strip"><TopicTags
        topics={TOPIC_ORDER}
        active={only === null ? [] : [data.topics[only]]}
        onToggle={(topic) => {
          const index = data.topics.indexOf(topic);
          setOnly(only === index ? null : index);
        }}
      /></div>
      <div ref={frame} className={css.cloud} style={{ height }}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`${data.points.length.toLocaleString("en-US")} paragraphs, placed close together when they mean something similar. Paragraphs on the same topic form groups.`}
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={() => setNear(null)}
        />
        {width >= NARROW
          ? labels.map(({ topic, index, x, y, clash }) => (
              <span
                key={topic}
                className={css.cloudLabel}
                data-hidden={!sorted || (only === null ? clash : only !== index) || read !== null || undefined}
                style={{ ...spot(x, y), left: Math.min(width - EDGE, Math.max(EDGE, spot(x, y).left)) }}
              >
                {styleOf(topic).label}
              </span>
            ))
          : null}
        {read ? (
          <p
            className={css.card}
            data-left={read[0] > GRID * 0.65 || undefined}
            data-up={read[1] < GRID * 0.3 || undefined}
            style={{ ...spot(read[0], read[1]), "--c": styleOf(data.topics[read[2]]).colour } as CSSProperties}
          >
            <b>
              {formatCountry(read[4])}, {read[3]}
            </b>
            <em>{styleOf(data.topics[read[2]]).label}</em>
            {read[5]}…
          </p>
        ) : null}
      </div>
      <button type="button" className={css.button} onClick={() => setSorted(!sorted)}>
        {sorted ? "Mix them again" : "Sort by meaning"}
      </button>
    </div>
  );
}
