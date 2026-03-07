import type { TableArtifactViewModel } from "@/lib/agent/types"

interface TableArtifactProps {
  artifact: TableArtifactViewModel
}

export function TableArtifact({ artifact }: TableArtifactProps) {
  const columns = getColumns(artifact.rows)

  return (
    <section className="rounded-xl border border-border/80 bg-card/70 p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{artifact.title}</h3>
          <p className="text-xs text-muted-foreground">Table artifact from `{artifact.sourceTool}`</p>
        </div>
        {artifact.url ? (
          <a
            href={artifact.url}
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
            {artifact.rows.slice(0, 8).map((row, index) => (
              <tr key={`${artifact.id}-row-${index}`} className="odd:bg-background/40">
                {columns.map((column) => (
                  <td key={`${artifact.id}-${index}-${column}`} className="border-b px-3 py-2 align-top">
                    {toText(row[column])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {artifact.rows.length > 8 ? (
        <p className="mt-2 text-xs text-muted-foreground">Previewing 8/{artifact.rows.length} rows.</p>
      ) : null}
    </section>
  )
}

function getColumns(rows: Record<string, unknown>[]): string[] {
  const set = new Set<string>()
  for (const row of rows) {
    Object.keys(row).forEach((key) => set.add(key))
  }
  return [...set]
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
