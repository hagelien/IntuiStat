"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { Layout, Config, PlotData } from "plotly.js";

// Dynamic import of Plotly to avoid SSR issues
const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full min-h-[300px] bg-slate-50 dark:bg-slate-900 rounded-lg">
      <div className="text-slate-400">Loading chart...</div>
    </div>
  ),
});

interface PlotlyChartProps {
  data: Partial<PlotData>[];
  title?: string;
  xTitle?: string;
  yTitle?: string;
  height?: number;
  showLegend?: boolean;
  className?: string;
  annotations?: Partial<Plotly.Annotations>[];
  shapes?: Partial<Plotly.Shape>[];
}

const defaultConfig: Partial<Config> = {
  responsive: true,
  displayModeBar: true,
  displaylogo: false,
  modeBarButtonsToRemove: [
    "pan2d",
    "select2d",
    "lasso2d",
    "autoScale2d",
    "toggleSpikelines",
  ],
};

export function PlotlyChart({
  data,
  title,
  xTitle,
  yTitle,
  height = 350,
  showLegend = true,
  className = "",
  annotations = [],
  shapes = [],
}: PlotlyChartProps) {
  const layout: Partial<Layout> = useMemo(
    () => ({
      title: title
        ? {
            text: title,
            font: { size: 14, color: "#374151" },
            x: 0.5,
            xanchor: "center",
          }
        : undefined,
      xaxis: {
        title: xTitle
          ? { text: xTitle, font: { size: 12, color: "#6b7280" } }
          : undefined,
        gridcolor: "#e5e7eb",
        zerolinecolor: "#d1d5db",
        tickfont: { size: 11, color: "#6b7280" },
      },
      yaxis: {
        title: yTitle
          ? { text: yTitle, font: { size: 12, color: "#6b7280" } }
          : undefined,
        gridcolor: "#e5e7eb",
        zerolinecolor: "#d1d5db",
        tickfont: { size: 11, color: "#6b7280" },
      },
      showlegend: showLegend,
      legend: {
        orientation: "h",
        yanchor: "bottom",
        y: -0.25,
        xanchor: "center",
        x: 0.5,
        font: { size: 11 },
      },
      margin: { t: title ? 50 : 30, r: 30, b: showLegend ? 70 : 50, l: 60 },
      paper_bgcolor: "transparent",
      plot_bgcolor: "transparent",
      hovermode: "closest",
      annotations,
      shapes,
    }),
    [title, xTitle, yTitle, showLegend, annotations, shapes]
  );

  return (
    <div className={`w-full ${className}`}>
      <Plot
        data={data}
        layout={layout}
        config={defaultConfig}
        style={{ width: "100%", height }}
        useResizeHandler
      />
    </div>
  );
}

// Color palette for consistent styling
export const chartColors = {
  primary: "#2563eb", // blue-600
  secondary: "#16a34a", // green-600
  tertiary: "#dc2626", // red-600
  quaternary: "#9333ea", // purple-600
  quinary: "#ea580c", // orange-600
  gray: "#6b7280", // gray-500
  lightGray: "#9ca3af", // gray-400
};

// Helper to create a line trace
export function createLineTrace(
  x: number[],
  y: number[],
  name: string,
  color: string = chartColors.primary,
  options: Partial<PlotData> = {}
): Partial<PlotData> {
  return {
    x,
    y,
    type: "scatter" as const,
    mode: "lines" as const,
    name,
    line: { color, width: 2 },
    ...options,
  };
}

// Helper to create a filled area trace
export function createAreaTrace(
  x: number[],
  y: number[],
  name: string,
  color: string = chartColors.primary,
  fillColor?: string,
  options: Partial<PlotData> = {}
): Partial<PlotData> {
  return {
    x,
    y,
    type: "scatter" as const,
    mode: "lines" as const,
    name,
    line: { color, width: 2 },
    fill: "tozeroy" as const,
    fillcolor: fillColor ?? `${color}33`,
    ...options,
  };
}

// Helper to create a bar trace
export function createBarTrace(
  x: (string | number)[],
  y: number[],
  name: string,
  color: string | string[] = chartColors.primary,
  options: Partial<PlotData> = {}
): Partial<PlotData> {
  return {
    x,
    y,
    type: "bar" as const,
    name,
    marker: { color },
    ...options,
  };
}

// Helper to create a scatter trace
export function createScatterTrace(
  x: number[],
  y: number[],
  name: string,
  color: string = chartColors.primary,
  options: Partial<PlotData> = {}
): Partial<PlotData> {
  return {
    x,
    y,
    type: "scatter" as const,
    mode: "markers" as const,
    name,
    marker: { color, size: 8 },
    ...options,
  };
}

// Helper to create horizontal/vertical line annotation
export function createHorizontalLine(
  y: number,
  color: string = chartColors.gray,
  dash: "solid" | "dash" | "dot" = "dash"
): Partial<Plotly.Shape> {
  return {
    type: "line",
    xref: "paper",
    x0: 0,
    x1: 1,
    yref: "y",
    y0: y,
    y1: y,
    line: { color, width: 1, dash },
  };
}

export function createVerticalLine(
  x: number,
  color: string = chartColors.gray,
  dash: "solid" | "dash" | "dot" = "dash"
): Partial<Plotly.Shape> {
  return {
    type: "line",
    xref: "x",
    x0: x,
    x1: x,
    yref: "paper",
    y0: 0,
    y1: 1,
    line: { color, width: 1, dash },
  };
}
