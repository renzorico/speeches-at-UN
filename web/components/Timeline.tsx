import type { ReactNode } from "react";

interface TimelineProps {
  firstYear: number;
  length: number;
  /** Position of the year in view. */
  at: number;
  running: boolean;
  onPick: (at: number) => void;
  onToggle: () => void;
  /** SVG drawn on a grid of `length` by 100. Nothing after the year in view is hidden, only faded. */
  children: ReactNode;
}

const TICKS = [1946, 1960, 1970, 1980, 1990, 2000, 2010, 2021];

/** A play button and the years. The drawing is also the slider. */
export default function Timeline({ firstYear, length, at, running, onPick, onToggle, children }: TimelineProps) {
  const left = (position: number) => `${((position + 0.44) / length) * 100}%`;
  return (
    <div className="timeline">
      <button type="button" onClick={onToggle} aria-label={running ? "Pause" : "Play"}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {running ? <path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z" /> : <path d="M6 3.500v17L20.500 12z" />}
        </svg>
      </button>
      <div>
        <svg viewBox={`0 0 ${length} 100`} preserveAspectRatio="none" aria-hidden="true">
          {children}
        </svg>
        <span className="timeline__cursor" style={{ left: left(at) }} aria-hidden="true" />
        <input
          type="range"
          aria-label="Year"
          aria-valuetext={String(firstYear + at)}
          min={0}
          max={length - 1}
          value={at}
          onChange={(event) => onPick(Number(event.target.value))}
        />
        <p aria-hidden="true">
          {TICKS.map((tick) => (
            <span key={tick} style={{ left: left(tick - firstYear) }}>
              {tick}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

/** One bar per year, for the timelines that show amounts. */
export function YearBars({ values, at }: { values: number[]; at: number }) {
  const max = Math.max(1, ...values);
  return values.map((value, position) => (
    <rect
      key={position}
      className="timeline__bar"
      data-current={position === at || undefined}
      x={position}
      y={100 - (value / max) * 92}
      width={0.88}
      height={(value / max) * 92}
    />
  ));
}
