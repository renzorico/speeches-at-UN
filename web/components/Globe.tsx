"use client";

import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Land } from "@/lib/data";
import { useReducedMotion, useSize } from "@/lib/hooks";
import { ringsOf, toAngles, toPolar, toSphere, turn, turnBack, type Vector } from "@/lib/sphere";

export interface Spike {
  land: Land;
  /** Height, from 0 to 1. */
  size: number;
  label?: string;
}

interface GlobeProps {
  lands: Land[];
  fillOf: (land: Land) => string;
  label: string;
  /** What the note next to the pointer says. */
  describe: (land: Land) => string;
  spikes?: Spike[];
  /** The globe turns to this land and stays there. Without one it keeps turning. */
  focus?: Land | null;
  onPick?: (land: Land) => void;
}

interface Shape {
  land: Land;
  rings: Vector[][];
  centre: Vector;
}

const SPIN_PER_SECOND = 0.14;
const EASE_PER_SECOND = 3.2;
const GROW_PER_SECOND = 5;
const SMALLEST_SPIKE = 0.002;
const REST_LATITUDE = 0.32;
const MAX_LATITUDE = 1.35;
const START_LONGITUDE = 0.25;
const MAX_FRAME_SECONDS = 0.05;
const SPIKE_REACH = 0.5;
/** How much of that is kept free around the globe. A label may touch the edge. */
const SPIKE_ROOM = 0.24;
/** Labels keep this distance from the sides, in pixels. */
const LABEL_MARGIN = 8;
/** With spikes, the globe stops a little to the side, because from the front a spike is only a dot. */
const SIDE_VIEW = { longitude: 0.5, latitude: 0.45 };
/** How close to a small island the pointer has to be, on a sphere of radius 1. */
const NEAR = 0.05;
const CLICK_PIXELS = 5;
const SCENE = { sea: "#ffffff", line: "rgba(21,23,28,0.10)", rim: "rgba(21,23,28,0.16)", mark: "#15171c" };
/** White around a spike, so that it is seen on any background. */
const SPIKE_EDGE = 3;
const GRID: Vector[][] = [
  ...[-60, -30, 0, 30, 60].map((latitude) => ({ latitude, longitude: null })),
  ...Array.from({ length: 12 }, (_, index) => ({ latitude: null, longitude: index * 30 })),
].map(({ latitude, longitude }) =>
  Array.from({ length: 61 }, (_, step): Vector => {
    const lat = ((latitude ?? -90 + step * 3) * Math.PI) / 180;
    const lon = ((longitude ?? step * 6) * Math.PI) / 180;
    return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
  }),
);

const shortest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The world as a globe that turns by itself. Drag it, point at it, click it. */
export default function Globe({
  lands,
  fillOf,
  label,
  describe,
  spikes,
  focus = null,
  onPick,
}: GlobeProps) {
  const [frame, width, height] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef({ longitude: START_LONGITUDE, latitude: REST_LATITUDE, over: false, left: null as Land | null });
  const grown = useRef(new Map<Land, number>());
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const still = useReducedMotion();
  const [stopped, setStopped] = useState<boolean | null>(null);
  const [tip, setTip] = useState<{ land: Land; x: number; y: number } | null>(null);
  const spinning = !(stopped ?? still);
  const radius = Math.max(0, (Math.min(width, height) / 2 - 12) / (spikes ? 1 + SPIKE_ROOM : 1));

  const shapes = useMemo(
    () => lands.map((land): Shape => ({ land, rings: ringsOf(land.outline), centre: toSphere(...land.centre) })),
    [lands],
  );
  const centres = useMemo(() => new Map(shapes.map((shape) => [shape.land, shape.centre])), [shapes]);
  // For finding the land under the pointer on the flat map. Paths only exist in the browser.
  const paths = useRef<Map<Land, Path2D> | null>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || radius === 0) return;
    const ratio = window.devicePixelRatio;
    if (element.width !== width * ratio || element.height !== height * ratio) {
      element.width = width * ratio;
      element.height = height * ratio;
    }
    const family = getComputedStyle(element).fontFamily;
    const [midX, midY] = [width / 2, height / 2];
    let request = 0;
    let before = performance.now();

    /** Spikes grow and shrink towards their size. */
    function grow(seconds: number) {
      const share = still ? 1 : 1 - Math.exp(-GROW_PER_SECOND * seconds);
      const wanted = new Map((spikes ?? []).map((spike) => [spike.land, spike.size]));
      for (const land of new Set([...grown.current.keys(), ...wanted.keys()])) {
        const now = grown.current.get(land) ?? 0;
        const next = now + ((wanted.get(land) ?? 0) - now) * share;
        if (next < SMALLEST_SPIKE && !wanted.has(land)) grown.current.delete(land);
        else grown.current.set(land, next);
      }
    }

    function move(seconds: number) {
      const at = view.current;
      if (drag.current) return;
      const target = focus && at.left !== focus ? centres.get(focus) : undefined;
      if (target) {
        const [longitude, latitude] = toAngles(target);
        const share = still ? 1 : 1 - Math.exp(-EASE_PER_SECOND * seconds);
        const [aside, below] = spikes ? [SIDE_VIEW.longitude, SIDE_VIEW.latitude] : [0, 0];
        at.longitude += shortest(longitude - aside - at.longitude) * share;
        at.latitude += (Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude * 0.8 - below)) - at.latitude) * share;
      } else if (!focus && spinning && !at.over) {
        at.longitude -= SPIN_PER_SECOND * seconds;
        at.latitude += (REST_LATITUDE - at.latitude) * (1 - Math.exp(-seconds));
      }
    }

    function draw() {
      if (!context) return;
      const { longitude, latitude } = view.current;
      const seen = (point: Vector) => turn(point, longitude, latitude);
      const xOf = (point: Vector, reach = 1) => midX + point[0] * radius * reach;
      const yOf = (point: Vector, reach = 1) => midY - point[1] * radius * reach;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const labels = new Map((spikes ?? []).map((spike) => [spike.land, spike.label]));
      const drawn = [...grown.current].flatMap(([land, size]) => {
        const centre = centres.get(land);
        return centre ? [{ size, label: labels.get(land), base: seen(centre), reach: 1 + SPIKE_REACH * size }] : [];
      });
      const drawSpikes = (front: boolean) => {
        for (const { base, reach, size } of drawn) {
          if (base[2] > 0 !== front) continue;
          context.beginPath();
          context.moveTo(xOf(base), yOf(base));
          context.lineTo(xOf(base, reach), yOf(base, reach));
          const thickness = 2 + 7 * Math.sqrt(size);
          context.lineCap = "round";
          context.lineWidth = thickness + SPIKE_EDGE;
          context.strokeStyle = SCENE.sea;
          context.stroke();
          context.lineWidth = thickness;
          context.strokeStyle = SCENE.mark;
          context.stroke();
        }
      };

      drawSpikes(false);
      context.beginPath();
      context.arc(midX, midY, radius, 0, Math.PI * 2);
      context.fillStyle = SCENE.sea;
      context.fill();

      context.lineWidth = 1;
      context.strokeStyle = SCENE.line;
      for (const line of GRID) {
        context.beginPath();
        let down = false;
        for (const point of line) {
          const at = seen(point);
          if (at[2] <= 0) down = false;
          else if (down) context.lineTo(xOf(at), yOf(at));
          else {
            context.moveTo(xOf(at), yOf(at));
            down = true;
          }
        }
        context.stroke();
      }

      for (const { land, rings, centre } of shapes) {
        const marked = land === focus || land === tip?.land;
        context.fillStyle = fillOf(land);
        context.beginPath();
        let visible = false;
        for (const ring of rings) {
          const points = ring.map(seen);
          if (points.every((point) => point[2] <= 0)) continue;
          visible = true;
          points.forEach((point, index) => {
            // What is over the horizon is pushed to the edge, so the shape stays closed.
            const push = point[2] > 0 ? 1 : 1 / Math.max(1e-6, Math.hypot(point[0], point[1]));
            if (index === 0) context.moveTo(xOf(point, push), yOf(point, push));
            else context.lineTo(xOf(point, push), yOf(point, push));
          });
          context.closePath();
        }
        const at = seen(centre);
        if (rings.length === 0 && at[2] > 0) {
          visible = true;
          context.arc(xOf(at), yOf(at), marked ? 6 : 3.2, 0, Math.PI * 2);
        }
        if (!visible) continue;
        context.fill();
        context.lineWidth = marked ? 2.5 : 0.7;
        context.strokeStyle = marked ? SCENE.mark : SCENE.sea;
        if (rings.length > 0 || marked) context.stroke();
      }

      const shade = context.createRadialGradient(midX - radius * 0.3, midY - radius * 0.35, radius * 0.4, midX, midY, radius);
      shade.addColorStop(0, "rgba(0,0,0,0)");
      shade.addColorStop(1, SCENE.rim);
      context.beginPath();
      context.arc(midX, midY, radius, 0, Math.PI * 2);
      context.fillStyle = shade;
      context.fill();

      drawSpikes(true);
      context.font = `700 14px ${family}`;
      context.textAlign = "center";
      context.lineJoin = "round";
      for (const { base, reach, label: text } of drawn) {
        if (!text || base[2] < 0.1) continue;
        const half = context.measureText(text).width / 2 + LABEL_MARGIN;
        const x = Math.max(half, Math.min(width - half, xOf(base, reach)));
        const y = yOf(base, reach) - 9;
        context.lineWidth = 4;
        context.strokeStyle = SCENE.sea;
        context.strokeText(text, x, y);
        context.fillStyle = SCENE.mark;
        context.fillText(text, x, y);
      }
    }

    function tick(now: number) {
      const seconds = Math.min(MAX_FRAME_SECONDS, (now - before) / 1000);
      move(seconds);
      grow(seconds);
      before = now;
      draw();
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  });

  function landAt(x: number, y: number): Land | null {
    const across = (x - width / 2) / radius;
    const up = (height / 2 - y) / radius;
    const depth = 1 - across ** 2 - up ** 2;
    if (depth <= 0) return null;
    const point = turnBack([across, up, Math.sqrt(depth)], view.current.longitude, view.current.latitude);
    let nearest: Land | null = null;
    let best = NEAR;
    for (const { land, rings, centre } of shapes) {
      if (rings.length > 0) continue;
      const distance = Math.hypot(centre[0] - point[0], centre[1] - point[1], centre[2] - point[2]);
      if (distance < best) [best, nearest] = [distance, land];
    }
    if (nearest) return nearest;
    paths.current ??= new Map(lands.filter((land) => land.outline).map((land) => [land, new Path2D(land.outline)]));
    const context = canvas.current?.getContext("2d");
    if (!context) return null;
    context.setTransform(1, 0, 0, 1, 0, 0);
    const [flatX, flatY] = toPolar(point);
    for (const [land, path] of paths.current) if (context.isPointInPath(path, flatX, flatY)) return land;
    return null;
  }

  const spotOf = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  function handleMove(event: PointerEvent<HTMLCanvasElement>) {
    const { x, y } = spotOf(event);
    view.current.over = true;
    if (drag.current) {
      const [stepX, stepY] = [x - drag.current.x, y - drag.current.y];
      drag.current = { x, y, moved: drag.current.moved + Math.hypot(stepX, stepY) };
      if (drag.current.moved > CLICK_PIXELS) {
        view.current.left = focus;
        view.current.longitude -= stepX / radius;
        view.current.latitude = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, view.current.latitude + stepY / radius));
        setTip(null);
      }
      return;
    }
    const land = landAt(x, y);
    setTip(land ? { land, x, y } : null);
  }

  function handleUp(event: PointerEvent<HTMLCanvasElement>) {
    const clicked = drag.current !== null && drag.current.moved <= CLICK_PIXELS;
    drag.current = null;
    if (event.pointerType !== "mouse") view.current.over = false;
    if (!clicked) return;
    const { x, y } = spotOf(event);
    const land = landAt(x, y);
    setTip(land ? { land, x, y } : null);
    if (!land) return;
    view.current.left = null;
    onPick?.(land);
  }

  return (
    <div className="globe" ref={frame}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        data-pickable={(tip && onPick) || undefined}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { ...spotOf(event), moved: 0 };
        }}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={() => {
          drag.current = null;
          view.current.over = false;
        }}
        onPointerLeave={() => {
          view.current.over = false;
          setTip(null);
        }}
      />
      {tip ? (
        <p className="tip" style={{ left: tip.x, top: tip.y }} data-left={tip.x > width * 0.6 || undefined}>
          {describe(tip.land)}
        </p>
      ) : null}
      {focus ? null : (
        <button type="button" className="globe__spin" onClick={() => setStopped(spinning)}>
          {spinning ? "Stop turning" : "Turn"}
        </button>
      )}
    </div>
  );
}
