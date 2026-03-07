"use client"

import { Play, RotateCcw, Square } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import type { RunStatus } from "@/lib/agent/types"

interface PromptBoxProps {
  status: RunStatus
  onSubmit: (prompt: string) => Promise<void>
  onCancel: () => void
  onReset: () => void
}

export function PromptBox({ status, onSubmit, onCancel, onReset }: PromptBoxProps) {
  const [prompt, setPrompt] = useState("")
  const isRunning = status === "running"

  const submit = async () => {
    if (!prompt.trim() || isRunning) {
      return
    }
    await onSubmit(prompt)
  }

  return (
    <div className="rounded-2xl border bg-card/90 p-3 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <label htmlFor="prompt" className="sr-only">
        Ask the data agent
      </label>
      <textarea
        id="prompt"
        className="max-h-48 min-h-24 w-full resize-y rounded-xl border border-border/80 bg-background/70 p-3 text-sm leading-relaxed outline-none ring-primary/50 transition placeholder:text-muted-foreground focus-visible:ring-2"
        placeholder="Ask a question about your dataset. Example: Compare churn by contract type and show a chart."
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault()
            void submit()
          }
        }}
      />
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Press Ctrl/Cmd + Enter to run.</p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onReset} disabled={isRunning}>
            <RotateCcw className="mr-2 size-4" />
            New Run
          </Button>
          {isRunning ? (
            <Button type="button" variant="destructive" onClick={onCancel}>
              <Square className="mr-2 size-4" />
              Cancel
            </Button>
          ) : (
            <Button type="button" onClick={() => void submit()} disabled={!prompt.trim()}>
              <Play className="mr-2 size-4" />
              Run Agent
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
