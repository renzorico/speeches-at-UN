"use client";

import { useCallback, useSyncExternalStore } from "react";

const URL_CHANGE_EVENT = "urlstatechange";
const LIST_SEPARATOR = "|";
const EMPTY_LIST = "~none~";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_CHANGE_EVENT, onChange);
  };
}

const getSnapshot = (): string => window.location.search;
const getServerSnapshot = (): string => "";

function writeParam(key: string, value: string | null): void {
  const params = new URLSearchParams(window.location.search);
  if (value === null || value === "") params.delete(key);
  else params.set(key, value);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  window.dispatchEvent(new Event(URL_CHANGE_EVENT));
}

/** String state mirrored into the URL query string (shareable links). */
export function useUrlState(key: string, initial: string): [string, (next: string) => void] {
  const search = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const value = new URLSearchParams(search).get(key) ?? initial;
  const setValue = useCallback((next: string) => writeParam(key, next), [key]);
  return [value, setValue];
}

export function useUrlNumber(key: string, initial: number): [number, (next: number) => void] {
  const [raw, setRaw] = useUrlState(key, String(initial));
  const parsed = Number(raw);
  const setValue = useCallback((next: number) => setRaw(String(next)), [setRaw]);
  return [Number.isFinite(parsed) ? parsed : initial, setValue];
}

export function useUrlList(key: string, initial: string[]): [string[], (next: string[]) => void] {
  const [raw, setRaw] = useUrlState(key, initial.join(LIST_SEPARATOR));
  const list = raw === EMPTY_LIST || raw === "" ? [] : raw.split(LIST_SEPARATOR);
  const setValue = useCallback(
    (next: string[]) => {
      // An explicitly empty list must survive a reload, so store a sentinel instead of removing the key.
      setRaw(next.length === 0 ? EMPTY_LIST : next.join(LIST_SEPARATOR));
    },
    [setRaw],
  );
  return [list, setValue];
}
