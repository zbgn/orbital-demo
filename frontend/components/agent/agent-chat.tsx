"use client"

import { Sparkle } from "lucide-react"
import { useEffect, useRef } from "react"
import { AgentTrace } from "@/components/agent/agent-trace"
import { PromptBox } from "@/components/agent/prompt-box"
import { Button } from "@/components/ui/button"
import { useAgentStream } from "@/hooks/use-agent-stream"

const EXAMPLE_PROMPTS = [
  "Segment customers by tenure and show churn trend as a plot.",
  "Summarize average car price by brand and year in a table.",
  "Find top 5 sales regions by revenue, then provide a concise recommendation.",
]

export function AgentChat() {
  const { state, startRun, cancelRun, resetRun } = useAgentStream()
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [])

  return (
    <main className="relative min-h-svh overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,oklch(0.95_0.04_188_/_0.6),transparent_50%),linear-gradient(to_bottom,transparent,oklch(0.98_0.01_106_/_0.5))] dark:bg-[radial-gradient(circle_at_top,oklch(0.32_0.05_188_/_0.35),transparent_50%),linear-gradient(to_bottom,transparent,oklch(0.2_0.005_49_/_0.35))]" />

      <div className="relative mx-auto flex min-h-svh w-full max-w-5xl flex-col px-4 py-6 md:px-8">
        <header className="mb-6 rounded-2xl border bg-card/80 p-4 backdrop-blur supports-[backdrop-filter]:bg-card/65">
          <div className="flex items-center gap-2">
            <Sparkle className="size-4 text-primary" />
            <h1 className="text-lg font-semibold">Orbital Agent Trace</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Streamed reasoning, tool calls, artifacts, and final answer from a single run lifecycle.
          </p>
          {state.status === "idle" ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <Button
                  key={prompt}
                  variant="outline"
                  size="sm"
                  onClick={() => void startRun(prompt)}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          ) : null}
        </header>

        <section className="flex-1 overflow-y-auto pb-40">
          <AgentTrace state={state} />
          <div ref={bottomRef} />
        </section>

        <div className="sticky bottom-0 mt-4 border-t border-border/70 bg-background/70 pt-4 backdrop-blur supports-[backdrop-filter]:bg-background/40">
          <PromptBox
            status={state.status}
            onSubmit={startRun}
            onCancel={cancelRun}
            onReset={resetRun}
          />
        </div>
      </div>
    </main>
  )
}
