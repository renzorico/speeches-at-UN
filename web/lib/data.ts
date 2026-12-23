"use client";

import { useEffect, useState } from "react";

export interface TopicInfo {
  name: string;
  words: string[];
  count: number;
}

export interface Meta {
  topics: TopicInfo[];
  countries: string[];
  iso: string[];
  continents: string[];
  yearMin: number;
  yearMax: number;
}

/** [year, countryIndex, topicIndex, count] — indices point into Meta. */
export type CountRow = [number, number, number, number];

export interface CountsData {
  rows: CountRow[];
}

export interface UmapData {
  countries: string[];
  topics: string[];
  continents: string[];
  continentOfCountry: string[];
  /** [year, countryIndex, topicIndex, count, x, y, continentIndex] */
  rows: [number, number, number, number, number, number, number][];
}

export interface MentionedData {
  countries: string[];
  iso3: (string | null)[];
  topics: string[];
  /** [year, topicIndex, countryIndex, count] */
  rows: [number, number, number, number][];
}

export interface Land {
  name: string;
  iso: string | null;
  /** Index into Meta.countries, or null when this land never spoke. */
  country: number | null;
  /** One letter per year: the topic it spoke about most ("a" is the first), or "." when it did not speak. */
  topics: string;
  centre: [number, number];
  /** Empty when the land is too small to draw; it becomes a dot. */
  outline: string;
}

export interface WorldData {
  firstYear: number;
  topics: string[];
  /** For every year, how many countries put each topic first. */
  tally: number[][];
  lands: Land[];
}

export type WordCount = [string, number];

const cache = new Map<string, Promise<unknown>>();

export function fetchJson<T>(path: string): Promise<T> {
  const cached = cache.get(path);
  if (cached) return cached as Promise<T>;

  const request = fetch(path).then((response) => {
    if (!response.ok) {
      cache.delete(path);
      throw new Error(`Failed to load ${path} (${response.status})`);
    }
    return response.json() as Promise<T>;
  });
  cache.set(path, request);
  return request;
}

export interface JsonState<T> {
  data: T | null;
  error: string | null;
}

/** Loads a static JSON file; a null path means "nothing to load yet". */
export function useJson<T>(path: string | null): JsonState<T> {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null }>({
    path: null,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    fetchJson<T>(path)
      .then((data) => {
        if (!cancelled) setState({ path, data, error: null });
      })
      .catch((error: Error) => {
        if (!cancelled) setState({ path, data: null, error: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (state.path !== path) return { data: null, error: null };
  return { data: state.data, error: state.error };
}
