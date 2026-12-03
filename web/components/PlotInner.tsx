"use client";

import type { Config, Layout } from "plotly.js";
import Plotly from "plotly.js-dist-min";
import type { PlotParams } from "react-plotly.js";
import createPlotlyComponent from "react-plotly.js/factory";

const BasePlot = createPlotlyComponent(Plotly);

const BASE_LAYOUT: Partial<Layout> = {
  autosize: true,
  font: { family: "inherit", color: "#1e293b" },
  margin: { l: 50, r: 20, t: 40, b: 40 },
  paper_bgcolor: "rgba(0,0,0,0)",
};

const BASE_CONFIG: Partial<Config> = { responsive: true, displaylogo: false };

export default function PlotInner({ layout, config, style, ...rest }: PlotParams) {
  return (
    <BasePlot
      {...rest}
      layout={{ ...BASE_LAYOUT, ...(layout as Partial<Layout>) }}
      config={{ ...BASE_CONFIG, ...(config as Partial<Config> | undefined) }}
      style={{ width: "100%", ...style }}
      useResizeHandler
    />
  );
}
