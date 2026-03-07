"use client"

import { useCallback, useReducer, useRef } from "react"

import { replayAgentEvents } from "@/lib/agent/api"
import type { AgentEvent } from "@/lib/agent/events"
import { agentRunReducer, initialAgentRunState } from "@/lib/agent/reducer"
import type { ReplayOptions } from "@/lib/agent/types"

export function useReplayStream() {
  const [state, dispatch] = useReducer(agentRunReducer, initialAgentRunState)
  const abortControllerRef = useRef<AbortController | null>(null)

  const cancelReplay = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    dispatch({ type: "run_cancelled" })
  }, [])

  const resetReplay = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    dispatch({ type: "run_reset" })
  }, [])

  const startReplay = useCallback(async (events: AgentEvent[], options?: ReplayOptions) => {
    if (events.length === 0) {
      return
    }

    abortControllerRef.current?.abort()

    const runId = options?.runId ?? events[0].run_id
    dispatch({ type: "run_started", runId, prompt: "Replay run" })

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      await replayAgentEvents({
        events,
        signal: controller.signal,
        delayMs: options?.delayMs,
        onEvent: (event) => dispatch({ type: "event_received", event }),
      })

      if (!controller.signal.aborted) {
        dispatch({ type: "run_completed" })
      }
    } catch (error) {
      if (controller.signal.aborted) {
        dispatch({ type: "run_cancelled" })
        return
      }

      const message = error instanceof Error ? error.message : "Unknown replay error"
      dispatch({ type: "stream_failed", runId, message })
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
    }
  }, [])

  return {
    state,
    startReplay,
    cancelReplay,
    resetReplay,
  }
}
