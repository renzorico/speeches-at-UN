"use client";

import { type CSSProperties, type ReactNode, useId, useState } from "react";
import type { Page } from "@/lib/pages";

export interface Option {
  value: string;
  label: string;
}

/** One screen: choose on the left, see in the middle, read on the right. */
export function Workspace({
  page,
  controls,
  read,
  children,
  style,
  scrolls = false,
}: {
  page: Page;
  controls?: ReactNode;
  read?: ReactNode;
  children: ReactNode;
  style?: CSSProperties;
  /** For pages with a long list, which cannot fit one screen. */
  scrolls?: boolean;
}) {
  return (
    <div className="work" data-scrolls={scrolls || undefined} data-read={read ? true : undefined} style={style}>
      <div className="work__side">
        <header>
          <h1>{page.label}</h1>
          <p>{page.line}</p>
        </header>
        {controls}
      </div>
      <div className="work__stage">{children}</div>
      {read ? <aside className="work__side work__side--read">{read}</aside> : null}
    </div>
  );
}

export function Loading({ page, error }: { page?: Page; error?: string | null }) {
  const message = (
    <p className="notice" role={error ? "alert" : "status"}>
      {error ?? "Loading…"}
    </p>
  );
  return page ? <Workspace page={page}>{message}</Workspace> : message;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <p className="field__label">{label}</p>
      {children}
    </div>
  );
}

export function Select({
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
  return (
    <select className="select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** A choice between two or three things, all visible. */
export function Switch({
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
  return (
    <div className="switch" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Newest first, because that is what people look for. */
export function yearOptions(min: number, max: number): Option[] {
  return Array.from({ length: Math.max(0, max - min + 1) }, (_, offset) => {
    const year = String(max - offset);
    return { value: year, label: year };
  });
}

export function YearRange({
  min,
  max,
  value: [start, end],
  onChange,
}: {
  min: number;
  max: number;
  value: [number, number];
  onChange: (next: [number, number]) => void;
}) {
  return (
    <div className="field__pair">
      <Select
        label="First year"
        value={String(start)}
        options={yearOptions(min, end)}
        onChange={(next) => onChange([Number(next), end])}
      />
      <span>to</span>
      <Select
        label="Last year"
        value={String(end)}
        options={yearOptions(start, max)}
        onChange={(next) => onChange([start, Number(next)])}
      />
    </div>
  );
}

/** Pick several from a long list: type to find, choose to add, click a name to remove it. */
export function MultiPick({
  label,
  options,
  selected,
  onChange,
  placeholder,
}: {
  label: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const labels = new Map(options.map((option) => [option.value, option.label]));

  function handleInput(text: string) {
    const match = options.find((option) => option.label.toLowerCase() === text.trim().toLowerCase());
    if (match && !selected.includes(match.value)) {
      onChange([...selected, match.value]);
      setDraft("");
      return;
    }
    setDraft(text);
  }

  return (
    <>
      <input
        className="input"
        aria-label={label}
        list={`${id}-options`}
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
      {selected.length > 0 ? (
        <div className="chosen">
          {selected.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`Remove ${labels.get(value) ?? value}`}
              onClick={() => onChange(selected.filter((item) => item !== value))}
            >
              {labels.get(value) ?? value}
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}

export interface RankItem {
  id: string;
  name: string;
  /** From 0 to 1. */
  share: number;
  value: string;
  colour?: string;
  /** A mark on the bar to compare with, from 0 to 1. */
  mark?: number;
}

/** Names with bars. They are buttons when something happens on a click. */
export function Ranking({
  items,
  active,
  onPick,
}: {
  items: RankItem[];
  active?: string | null;
  onPick?: (id: string) => void;
}) {
  return (
    <ol className="ranking">
      {items.map((item) => {
        const content = (
          <>
            <span>{item.name}</span>
            <b>{item.value}</b>
            <i>
              {item.mark === undefined ? null : <em style={{ left: `${item.mark * 100}%` }} />}
            </i>
          </>
        );
        return (
          <li key={item.id} style={{ "--share": item.share, ...(item.colour && { "--c": item.colour }) } as CSSProperties}>
            {onPick ? (
              <button type="button" aria-pressed={item.id === active} onClick={() => onPick(item.id)}>
                {content}
              </button>
            ) : (
              <div>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
