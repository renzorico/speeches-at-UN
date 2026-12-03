"use client";

import { useId, useState, type ReactNode } from "react";

export function PageHeader({ title, caption }: { title: string; caption?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
      {caption ? <p className="mt-2 max-w-3xl text-slate-600">{caption}</p> : null}
    </header>
  );
}

export function Loading({ error }: { error?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        {error}
      </p>
    );
  }
  return <div className="h-[420px] animate-pulse rounded-lg bg-slate-100" aria-label="Loading" />;
}

export function Controls({ children }: { children: ReactNode }) {
  return <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

const FIELD_CLASS =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-un-blue focus:outline-none focus:ring-2 focus:ring-un-blue/30";

export interface Option {
  value: string;
  label: string;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (next: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <select id={id} className={FIELD_CLASS} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function YearRangeField({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: [number, number];
  onChange: (next: [number, number]) => void;
}) {
  const [start, end] = value;
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}: {start}–{end}
      </span>
      <div className="flex flex-col gap-1">
        <input
          type="range"
          aria-label={`${label} start`}
          min={min}
          max={max}
          value={start}
          onChange={(event) => onChange([Math.min(Number(event.target.value), end), end])}
          className="accent-un-blue"
        />
        <input
          type="range"
          aria-label={`${label} end`}
          min={min}
          max={max}
          value={end}
          onChange={(event) => onChange([start, Math.max(Number(event.target.value), start)])}
          className="accent-un-blue"
        />
      </div>
    </div>
  );
}

export function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-un-blue"
      />
      {label}
    </label>
  );
}

/** Multi-select over a long list: type to search, pick to add, click a chip to remove. */
export function MultiPickField({
  label,
  options,
  selected,
  onChange,
  placeholder = "Type to add…",
}: {
  label: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const labelByValue = new Map(options.map((option) => [option.value, option.label]));

  function handleInput(text: string) {
    const match = options.find((option) => option.label.toLowerCase() === text.toLowerCase());
    if (match && !selected.includes(match.value)) {
      onChange([...selected, match.value]);
      setDraft("");
      return;
    }
    setDraft(text);
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={id}
        list={`${id}-options`}
        className={FIELD_CLASS}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => handleInput(event.target.value)}
      />
      <datalist id={`${id}-options`}>
        {options
          .filter((option) => !selected.includes(option.value))
          .map((option) => (
            <option key={option.value} value={option.label} />
          ))}
      </datalist>
      <div className="mt-2 flex flex-wrap gap-2">
        {selected.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onChange(selected.filter((item) => item !== value))}
            className="rounded-full bg-un-blue/10 px-3 py-1 text-sm text-slate-800 hover:bg-un-blue/20"
            aria-label={`Remove ${labelByValue.get(value) ?? value}`}
          >
            {labelByValue.get(value) ?? value} ×
          </button>
        ))}
      </div>
    </div>
  );
}

/** Toggle chips for a short list (topics). */
export function ChipToggleField({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <fieldset className="sm:col-span-2 lg:col-span-3">
      <legend className="mb-1 text-sm font-medium text-slate-700">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() =>
                onChange(active ? selected.filter((item) => item !== option.value) : [...selected, option.value])
              }
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                active
                  ? "border-un-blue bg-un-blue text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:border-un-blue"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
