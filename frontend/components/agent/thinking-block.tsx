import { BrainCircuit, ChevronDown, ChevronUp } from "lucide-react"
import { useEffect, useState } from "react"

import { ToolCallBlock } from "@/components/agent/tool-call-block"
import type { RunStatus, ToolCallViewModel } from "@/lib/agent/types"

interface ThinkingBlockProps {
  thinking: string
  toolCalls?: ToolCallViewModel[]
  status: RunStatus
}

export function ThinkingBlock({ thinking, toolCalls = [], status }: ThinkingBlockProps) {
  const [open, setOpen] = useState(status === "running")
  const hasThinking = thinking.trim().length > 0
  const preview = thinking.replace(/\s+/g, " ").trim().slice(0, 180)

  useEffect(() => {
    setOpen(status === "running")
  }, [status])

  if (!hasThinking && toolCalls.length === 0) {
    return null
  }

  return (
    <details
      open={open}
      onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}
      className="group rounded-xl border border-border/80 bg-card/50 p-4"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium">
        <BrainCircuit className="size-4 text-primary" />
        Reasoning Trace
        {toolCalls.length > 0 ? (
          <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-normal text-muted-foreground">
            {toolCalls.length} tool {toolCalls.length === 1 ? "call" : "calls"}
          </span>
        ) : null}
        {open ? (
          <ChevronUp className="size-4 text-muted-foreground" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
        )}
      </summary>
      {!open && hasThinking ? (
        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
          {preview}
          {thinking.length > preview.length ? "..." : ""}
        </p>
      ) : null}

      {hasThinking ? (
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {thinking}
        </pre>
      ) : null}

      {toolCalls.length > 0 ? (
        <div className="mt-4 space-y-3 border-t border-border/60 pt-3">
          {toolCalls.map((call) => (
            <ToolCallBlock key={call.id} call={call} />
          ))}
        </div>
      ) : null}
    </details>
  )
}
