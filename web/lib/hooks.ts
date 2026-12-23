"use client";

import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/** The size of an element in pixels, 0 until it is measured. */
export function useSize<T extends Element>(): [RefObject<T | null>, number, number] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size.width, size.height];
}

interface Player {
  at: number;
  running: boolean;
  pick: (at: number) => void;
  toggle: () => void;
}

/** Moves through `length` steps and rests on the last. Nothing starts alone when the visitor prefers less motion. */
export function usePlayer(length: number, stepMs: number, { start = 0, autoplay = true, held = false } = {}): Player {
  const still = useReducedMotion();
  const [at, setAt] = useState(start);
  const [playing, setPlaying] = useState<boolean | null>(null);
  const last = length - 1;
  const running = (playing ?? (autoplay && !still)) && at < last;

  useEffect(() => {
    if (!running || held) return;
    const timer = setTimeout(() => setAt(at + 1), stepMs);
    return () => clearTimeout(timer);
  }, [running, held, at, stepMs]);

  return {
    at: Math.min(at, last),
    running,
    pick: (next) => {
      setPlaying(false);
      setAt(Math.min(last, Math.max(0, next)));
    },
    toggle: () => {
      if (at >= last) setAt(0);
      setPlaying(!running);
    },
  };
}
