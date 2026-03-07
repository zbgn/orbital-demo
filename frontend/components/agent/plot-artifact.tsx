"use client"

import { AreaChart } from "lucide-react"
import dynamic from "next/dynamic"
import type { CSSProperties, ComponentType } from "react"
import { useMemo } from "react"
import { useTheme } from "next-themes"

import type { PlotArtifactViewModel } from "@/lib/agent/types"

const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading chart...</p>,
}) as ComponentType<{
  data: unknown[]
  layout?: Record<string, unknown>
  config?: Record<string, unknown>
  useResizeHandler?: boolean
  style?: CSSProperties
}>

interface PlotArtifactProps {
  artifact: PlotArtifactViewModel
}

interface NormalizedPlotSpec {
  data: unknown
  layout?: Record<string, unknown>
  config?: Record<string, unknown>
}

export function PlotArtifact({ artifact }: PlotArtifactProps) {
  const { resolvedTheme } = useTheme()
  const chartSpec = normalizePlotlySpec(artifact.plotSpec)
  const plotUrl = resolveArtifactUrl(artifact.url)
  const traceCount = Array.isArray(chartSpec?.data) ? chartSpec.data.length : null
  const isDarkTheme = resolvedTheme === "dark"
  const palette = useMemo(
    () =>
      isDarkTheme
        ? ["#67e8f9", "#22d3ee", "#06b6d4", "#0891b2", "#0e7490"]
        : ["#0891b2", "#0e7490", "#155e75", "#0369a1", "#0284c7"],
    [isDarkTheme],
  )
  const chartData = Array.isArray(chartSpec?.data) ? chartSpec.data : []
  const themedData = applyThemeToTraceColors(chartData, palette)
  const themedLayout = useMemo(() => {
    const axisLineColor = isDarkTheme ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.14)"
    const gridColor = isDarkTheme ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.08)"

    return {
      autosize: true,
      margin: { l: 40, r: 20, b: 40, t: 48 },
      template: undefined,
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      colorway: palette,
      font: {
        color: isDarkTheme ? "#f8fafc" : "#0f172a",
      },
      title: {
        font: {
          color: isDarkTheme ? "#f8fafc" : "#0f172a",
        },
      },
      legend: {
        font: {
          color: isDarkTheme ? "#e2e8f0" : "#1e293b",
        },
      },
      xaxis: {
        gridcolor: gridColor,
        linecolor: axisLineColor,
        tickfont: {
          color: isDarkTheme ? "#cbd5e1" : "#334155",
        },
        title: {
          font: {
            color: isDarkTheme ? "#e2e8f0" : "#1e293b",
          },
        },
      },
      yaxis: {
        gridcolor: gridColor,
        linecolor: axisLineColor,
        tickfont: {
          color: isDarkTheme ? "#cbd5e1" : "#334155",
        },
        title: {
          font: {
            color: isDarkTheme ? "#e2e8f0" : "#1e293b",
          },
        },
      },
    }
  }, [isDarkTheme, palette])

  return (
    <section className="rounded-xl border border-border/80 bg-card/70 p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AreaChart className="size-4 text-primary" />
          <div>
            <h3 className="text-sm font-semibold">{artifact.title}</h3>
            <p className="text-xs text-muted-foreground">Plot artifact from `{artifact.sourceTool}`</p>
          </div>
        </div>
        {plotUrl ? (
          <a
            href={plotUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-primary hover:underline"
          >
            Open plot
          </a>
        ) : null}
      </header>

      <div className="rounded-lg border bg-background/60 p-4">
        {chartSpec ? (
          <div className="space-y-3">
            <Plot
              data={themedData}
              layout={mergeThemedLayout(chartSpec.layout, themedLayout)}
              config={{
                responsive: true,
                displaylogo: false,
                ...(isRecord(chartSpec.config) ? chartSpec.config : {}),
              }}
              useResizeHandler
              style={{ width: "100%", height: "360px" }}
            />
            <p className="text-xs text-muted-foreground">
              {traceCount !== null ? `Rendered ${traceCount} trace(s).` : "Rendered plot artifact."}
            </p>
          </div>
        ) : plotUrl ? (
          <div className="space-y-3">
            <iframe
              src={plotUrl}
              title={artifact.title}
              className="h-[420px] w-full rounded-md border bg-background"
              sandbox="allow-scripts allow-same-origin"
            />
            <p className="text-xs text-muted-foreground">
              Rendered from backend artifact URL.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Plot artifact does not include inline Plotly JSON. Open the artifact URL when available.
          </p>
        )}
      </div>
    </section>
  )
}

function normalizePlotlySpec(value: Record<string, unknown> | undefined): NormalizedPlotSpec | null {
  if (!value || !isRecord(value)) {
    return null
  }

  return {
    data: value.data,
    layout: isRecord(value.layout) ? value.layout : undefined,
    config: isRecord(value.config) ? value.config : undefined,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function resolveArtifactUrl(url: string | undefined): string | null {
  if (!url) {
    return null
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url
  }

  const baseUrl = process.env.NEXT_PUBLIC_AGENT_API_BASE_URL ?? "http://localhost:8000"
  return `${baseUrl}${url.startsWith("/") ? url : `/${url}`}`
}

function mergeThemedLayout(
  source: Record<string, unknown> | undefined,
  themedLayout: Record<string, unknown>,
): Record<string, unknown> {
  const base = isRecord(source) ? source : {}
  return deepMergeRecords(base, themedLayout)
}

function deepMergeRecords(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base }

  for (const [key, overrideValue] of Object.entries(override)) {
    const baseValue = merged[key]

    if (isRecord(baseValue) && isRecord(overrideValue)) {
      merged[key] = deepMergeRecords(baseValue, overrideValue)
      continue
    }

    merged[key] = overrideValue
  }

  return merged
}

const PLOTLY_DEFAULT_COLORS = [
  "#636efa",
  "#ef553b",
  "#00cc96",
  "#ab63fa",
  "#ffa15a",
  "#19d3f3",
  "#ff6692",
  "#b6e880",
  "#ff97ff",
  "#fecb52",
]

function applyThemeToTraceColors(data: unknown[], palette: string[]): unknown[] {
  return data.map((trace, index) => {
    if (!isRecord(trace)) {
      return trace
    }

    const themed = structuredClone(trace) as Record<string, unknown>
    const targetColor = palette[index % palette.length]

    if (isRecord(themed.marker) && shouldReplaceColor(themed.marker.color)) {
      themed.marker = {
        ...themed.marker,
        color: targetColor,
      }
    }

    if (isRecord(themed.line) && shouldReplaceColor(themed.line.color)) {
      themed.line = {
        ...themed.line,
        color: targetColor,
      }
    }

    if (shouldReplaceColor(themed["fillcolor"])) {
      themed["fillcolor"] = targetColor
    }

    return themed
  })
}

function shouldReplaceColor(value: unknown): boolean {
  if (typeof value !== "string") {
    return false
  }

  const normalized = value.trim().toLowerCase()
  return PLOTLY_DEFAULT_COLORS.includes(normalized)
}
