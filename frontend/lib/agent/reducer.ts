import {
  type AgentEvent,
  type ProtocolVersion,
  assertNever,
} from "@/lib/agent/events"
import {
  type AgentRunState,
  type ArtifactViewModel,
  type ToolCallViewModel,
  normalizeArtifactToViewModel,
} from "@/lib/agent/types"

type ReducerAction =
  | { type: "run_started"; runId: string; prompt: string }
  | { type: "event_received"; event: AgentEvent }
  | { type: "run_completed" }
  | { type: "run_cancelled" }
  | { type: "stream_failed"; runId: string; message: string }
  | { type: "run_reset" }

const DEFAULT_PROTOCOL_VERSION: ProtocolVersion = "v1"

export const initialAgentRunState: AgentRunState = {
  runId: null,
  prompt: "",
  status: "idle",
  protocolVersion: DEFAULT_PROTOCOL_VERSION,
  thinking: "",
  toolCalls: [],
  artifacts: [],
  events: [],
}

export function agentRunReducer(state: AgentRunState, action: ReducerAction): AgentRunState {
  switch (action.type) {
    case "run_started":
      return {
        ...initialAgentRunState,
        runId: action.runId,
        prompt: action.prompt,
        status: "running",
      }

    case "event_received": {
      const events = [...state.events, action.event]
      const derived = deriveAgentViewState(events)
      return {
        ...state,
        ...derived,
        events,
        runId: action.event.run_id,
        protocolVersion: action.event.protocol_version,
      }
    }

    case "run_completed":
      if (state.status === "running") {
        return { ...state, status: "completed" }
      }
      return state

    case "run_cancelled":
      if (state.status === "idle") {
        return state
      }
      return { ...state, status: "cancelled" }

    case "stream_failed": {
      const errorEvent = toClientErrorEvent(action.runId, action.message)
      const events = [...state.events, errorEvent]
      const derived = deriveAgentViewState(events)
      return {
        ...state,
        ...derived,
        events,
        runId: action.runId,
        status: "error",
      }
    }

    case "run_reset":
      return initialAgentRunState

    default:
      return assertNever(action)
  }
}

function deriveAgentViewState(events: AgentEvent[]) {
  let thinking = ""
  let finalAnswer: string | undefined
  let error: string | undefined
  let status: AgentRunState["status"] = "running"

  const toolCalls: ToolCallViewModel[] = []
  const artifacts: ArtifactViewModel[] = []

  for (const event of events) {
    switch (event.type) {
      case "thinking_start": {
        const initial = event.payload.message?.trim()
        if (initial) {
          thinking = initial
        }
        break
      }
      case "thinking_delta": {
        thinking += event.payload.text
        break
      }
      case "thinking_end": {
        const summary = event.payload.summary?.trim()
        if (summary && !thinking.includes(summary)) {
          thinking = thinking ? `${thinking}\n\n${summary}` : summary
        }
        break
      }
      case "tool_call_start": {
        toolCalls.push({
          id: event.event_id,
          name: event.payload.tool_name,
          arguments: event.payload.arguments,
          status: "running",
        })
        break
      }
      case "tool_call_result": {
        const call = [...toolCalls].reverse().find(
          (item) => item.name === event.payload.tool_name && item.status === "running",
        )

        if (call) {
          call.status = event.payload.success ? "success" : "error"
          call.output = event.payload.output
        } else {
          toolCalls.push({
            id: event.event_id,
            name: event.payload.tool_name,
            arguments: {},
            status: event.payload.success ? "success" : "error",
            output: event.payload.output,
          })
        }
        break
      }
      case "artifact_table":
      case "artifact_plot": {
        artifacts.push(normalizeArtifactToViewModel(event.payload))
        break
      }
      case "final_answer": {
        finalAnswer = event.payload.answer
        status = "completed"
        break
      }
      case "error": {
        error = event.payload.message
        status = "error"
        break
      }
      default:
        assertNever(event)
    }
  }

  return {
    status,
    thinking,
    toolCalls,
    artifacts,
    finalAnswer,
    error,
  }
}

function toClientErrorEvent(runId: string, message: string): AgentEvent {
  const timestamp = new Date().toISOString()

  return {
    protocol_version: DEFAULT_PROTOCOL_VERSION,
    event_id: `client-error-${timestamp}`,
    run_id: runId,
    timestamp,
    type: "error",
    payload: {
      message,
      code: "client_stream_error",
      retryable: true,
    },
  }
}
