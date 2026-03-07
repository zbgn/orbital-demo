"use client"

import { useEffect, useMemo, useState } from "react"

import { toApiArtifactUrl } from "@/lib/agent/artifact-url"
import type { TableArtifactViewModel } from "@/lib/agent/types"

interface TableArtifactProps {
  artifact: TableArtifactViewModel
}

export function TableArtifact({ artifact }: TableArtifactProps) {
  const [urlRows, setUrlRows] = useState<Record<string, unknown>[]>([])
  const [loadingUrlRows, setLoadingUrlRows] = useState(false)
  const apiArtifactUrl = toApiArtifactUrl(artifact.url)

  useEffect(() => {
    let cancelled = false

    async function loadRowsFromUrl() {
      if (artifact.rows.length > 0 || !apiArtifactUrl || artifact.mimeType !== "text/csv") {
        setUrlRows([])
        return
      }

      setLoadingUrlRows(true)
      try {
        const response = await fetch(apiArtifactUrl)
        if (!response.ok) {
          throw new Error(`Failed to fetch table artifact (${response.status})`)
        }

        const csvText = await response.text()
        if (!cancelled) {
          setUrlRows(parseCsvToRows(csvText))
        }
      } catch {
        if (!cancelled) {
          setUrlRows([])
        }
      } finally {
        if (!cancelled) {
          setLoadingUrlRows(false)
        }
      }
    }

    void loadRowsFromUrl()

    return () => {
      cancelled = true
    }
  }, [apiArtifactUrl, artifact.mimeType, artifact.rows])

  const effectiveRows = useMemo(
    () => (artifact.rows.length > 0 ? artifact.rows : urlRows),
    [artifact.rows, urlRows],
  )

  const columns = getColumns(effectiveRows)
  const previewRows = effectiveRows.slice(0, 8)
  const rowKeyCounts = new Map<string, number>()

  return (
    <section className="rounded-xl border border-border/80 bg-card/70 p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{artifact.title}</h3>
          <p className="text-xs text-muted-foreground">
            Table artifact from `{artifact.sourceTool}`
          </p>
        </div>
        {apiArtifactUrl ? (
          <a
            href={apiArtifactUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-primary hover:underline"
          >
            Open file
          </a>
        ) : null}
      </header>

      <div className="overflow-x-auto rounded-lg border bg-background/60">
        <table className="w-full min-w-[480px] border-collapse text-sm">
          <thead className="bg-muted/60 text-left">
            <tr>
              {columns.map((column) => (
                <th key={column} className="border-b px-3 py-2 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewRows.length > 0 ? (
              previewRows.map((row) => {
                const rowKeyBase = buildRowKeyBase(row, columns)
                const occurrence = (rowKeyCounts.get(rowKeyBase) ?? 0) + 1
                rowKeyCounts.set(rowKeyBase, occurrence)
                const rowKey = `${artifact.id}-${rowKeyBase}-${occurrence}`

                return (
                  <tr key={rowKey} className="odd:bg-background/40">
                    {columns.map((column) => (
                      <td key={`${rowKey}-${column}`} className="border-b px-3 py-2 align-top">
                        {toText(row[column])}
                      </td>
                    ))}
                  </tr>
                )
              })
            ) : (
              <tr>
                <td
                  colSpan={Math.max(columns.length, 1)}
                  className="px-3 py-4 text-xs text-muted-foreground"
                >
                  {loadingUrlRows
                    ? "Loading table preview..."
                    : "No inline table rows available. Open file to view full data."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {effectiveRows.length > 8 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Previewing 8/{effectiveRows.length} rows.
        </p>
      ) : null}
    </section>
  )
}

function getColumns(rows: Record<string, unknown>[]): string[] {
  const set = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      set.add(key)
    }
  }
  return [...set]
}

function buildRowKeyBase(row: Record<string, unknown>, columns: string[]): string {
  const serialized = columns.map((column) => `${column}:${toText(row[column])}`).join("|")
  return serialized || "empty-row"
}

function parseCsvToRows(csv: string): Record<string, unknown>[] {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  if (lines.length < 2) {
    return []
  }

  const headers = parseCsvLine(lines[0])
  const dataLines = lines.slice(1)

  return dataLines.map((line) => {
    const values = parseCsvLine(line)
    const row: Record<string, unknown> = {}

    headers.forEach((header, index) => {
      row[header] = values[index] ?? ""
    })

    return row
  })
}

function parseCsvLine(line: string): string[] {
  const values: string[] = []
  let current = ""
  let inQuotes = false

  for (let index = 0; index < line.length; index++) {
    const char = line[index]
    const next = line[index + 1]

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"'
        index++
      } else {
        inQuotes = !inQuotes
      }
      continue
    }

    if (char === "," && !inQuotes) {
      values.push(current)
      current = ""
      continue
    }

    current += char
  }

  values.push(current)
  return values
}

function toText(value: unknown): string {
  if (typeof value === "string") {
    return value
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (value == null) {
    return "-"
  }

  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}
