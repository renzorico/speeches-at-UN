"use client";

import dynamic from "next/dynamic";
import type { PlotParams } from "react-plotly.js";

// Plotly touches `window`, so it must load in the browser only.
const PlotInner = dynamic(() => import("./PlotInner"), {
  ssr: false,
  loading: () => <div className="h-[420px] animate-pulse rounded-lg bg-slate-100" aria-label="Loading chart" />,
});

export default function Plot(props: PlotParams) {
  return <PlotInner {...props} />;
}
