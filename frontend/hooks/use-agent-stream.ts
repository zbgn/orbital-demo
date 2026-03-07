"use client"

import { useCallback, useReducer, useRef } from "react"

import { streamAgentRun } from "@/lib/agent/api"
import { agentRunReducer, initialAgentRunState } from "@/lib/agent/reducer"

export function useAgentStream() {
  const [state, dispatch] = useReducer(agentRunReducer, initialAgentRunState)
  const abortControllerRef = useRef<AbortController | null>(null)

  const cancelRun = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    dispatch({ type: "run_cancelled" })
  }, [])

  const resetRun = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    dispatch({ type: "run_reset" })
  }, [])

  const startRun = useCallback(async (prompt: string) => {
    const question = prompt.trim()
    if (!question) {
      return
    }

    abortControllerRef.current?.abort()

    const runId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `run-${Date.now()}`

    dispatch({
      type: "run_started",
      runId,
      prompt: question,
    })

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      await streamAgentRun({
        question,
        signal: controller.signal,
        onEvent: (event) => {
          dispatch({
            type: "event_received",
            event,
          })
        },
      })

      if (!controller.signal.aborted) {
        dispatch({ type: "run_completed" })
      }
    } catch (error) {
      if (controller.signal.aborted) {
        dispatch({ type: "run_cancelled" })
        return
      }

      const message = error instanceof Error ? error.message : "Unknown stream error"
      dispatch({ type: "stream_failed", runId, message })
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
    }
  }, [])

  return {
    state,
    startRun,
    cancelRun,
    resetRun,
  }
}
