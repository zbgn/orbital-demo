import { AlertCircle, BotMessageSquare } from "lucide-react"

import { FinalAnswer } from "@/components/agent/final-answer"
import { PlotArtifact } from "@/components/agent/plot-artifact"
import { TableArtifact } from "@/components/agent/table-artifact"
import { ThinkingBlock } from "@/components/agent/thinking-block"
import { toApiArtifactUrl } from "@/lib/agent/artifact-url"
import { assertNever } from "@/lib/agent/events"
import type { AgentRunState, ArtifactViewModel } from "@/lib/agent/types"

interface AgentTraceProps {
  state: AgentRunState
}

export function AgentTrace({ state }: AgentTraceProps) {
  if (state.events.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border/80 bg-card/40 p-6 text-center">
        <BotMessageSquare className="mx-auto mb-3 size-6 text-muted-foreground" />
        <h2 className="text-lg font-medium">AI Trace Viewer</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Start a run to see reasoning, tool calls, artifacts, and final answer in real time.
        </p>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      <header className="rounded-xl border bg-card/50 p-3 text-xs text-muted-foreground">
        <p>
          Run: <span className="font-mono">{state.runId ?? "-"}</span>
        </p>
        <p>
          Status: <span className="font-medium text-foreground">{state.status}</span>
        </p>
      </header>

      <ThinkingBlock thinking={state.thinking} toolCalls={state.toolCalls} status={state.status} />

      {state.artifacts.map((artifact) => renderArtifact(artifact))}

      {state.finalAnswer ? <FinalAnswer answer={state.finalAnswer} /> : null}

      {state.error ? (
        <section className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          <header className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="size-4" />
            Run Error
          </header>
          <p className="text-sm">{state.error}</p>
        </section>
      ) : null}
    </div>
  )
}

function renderArtifact(artifact: ArtifactViewModel) {
  switch (artifact.kind) {
    case "table":
      return <TableArtifact key={artifact.id} artifact={artifact} />
    case "plot":
      return <PlotArtifact key={artifact.id} artifact={artifact} />
    case "file": {
      const fileUrl = toApiArtifactUrl(artifact.url)
      return (
        <section key={artifact.id} className="rounded-xl border border-border/80 bg-card/70 p-4">
          <h3 className="text-sm font-semibold">{artifact.title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            File artifact from `{artifact.sourceTool}`
          </p>
          {fileUrl ? (
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
            >
              Open file
            </a>
          ) : null}
        </section>
      )
    }
    default:
      return assertNever(artifact)
  }
}
