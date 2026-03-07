import { CheckCircle2, LoaderCircle, Wrench, XCircle } from "lucide-react"

import type { ToolCallViewModel } from "@/lib/agent/types"

interface ToolCallBlockProps {
  call: ToolCallViewModel
}

export function ToolCallBlock({ call }: ToolCallBlockProps) {
  return (
    <section className="rounded-xl border border-border/80 bg-card/60 p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="size-4 text-primary" />
          <h3 className="text-sm font-medium">Tool: {call.name}</h3>
        </div>
        <StatusPill status={call.status} />
      </header>
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Arguments</p>
          <pre className="overflow-x-auto rounded-lg border bg-background/70 p-3 text-xs leading-relaxed">
            {safeJson(call.arguments)}
          </pre>
        </div>
        {call.output !== undefined ? (
          <div>
            <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Result</p>
            <pre className="overflow-x-auto rounded-lg border bg-background/70 p-3 text-xs leading-relaxed">
              {safeJson(call.output)}
            </pre>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function StatusPill({ status }: { status: ToolCallViewModel["status"] }) {
  switch (status) {
    case "running":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" />
          Running
        </span>
      )
    case "success":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-3.5" />
          Success
        </span>
      )
    case "error":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-1 text-xs text-destructive">
          <XCircle className="size-3.5" />
          Error
        </span>
      )
    default:
      return null
  }
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}
