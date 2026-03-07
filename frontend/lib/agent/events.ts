import { z } from "zod"

export type ProtocolVersion = "v1"

export type AgentEventType =
  | "thinking_start"
  | "thinking_delta"
  | "thinking_end"
  | "tool_call_start"
  | "tool_call_result"
  | "artifact_table"
  | "artifact_plot"
  | "final_answer"
  | "error"

export type ArtifactKind = "table" | "plot" | "file"

const baseAgentEventSchema = z.object({
  protocol_version: z.literal("v1"),
  event_id: z.string().min(1),
  run_id: z.string().min(1),
  timestamp: z.string().min(1),
})

const artifactSchema = z.object({
  artifact_id: z.string().min(1),
  kind: z.enum(["table", "plot", "file"]),
  title: z.string().min(1),
  mime_type: z.string().min(1),
  url: z.string().nullable(),
  inline_data: z.unknown().nullable(),
  source_tool: z.string().min(1),
  created_at: z.string().min(1),
})

const thinkingStartEventSchema = baseAgentEventSchema.extend({
  type: z.literal("thinking_start"),
  payload: z.object({
    message: z.string().nullable().optional(),
  }),
})

const thinkingDeltaEventSchema = baseAgentEventSchema.extend({
  type: z.literal("thinking_delta"),
  payload: z.object({
    text: z.string(),
  }),
})

const thinkingEndEventSchema = baseAgentEventSchema.extend({
  type: z.literal("thinking_end"),
  payload: z.object({
    summary: z.string().nullable().optional(),
  }),
})

const toolCallStartEventSchema = baseAgentEventSchema.extend({
  type: z.literal("tool_call_start"),
  payload: z.object({
    tool_name: z.string().min(1),
    arguments: z.record(z.string(), z.unknown()),
  }),
})

const toolCallResultEventSchema = baseAgentEventSchema.extend({
  type: z.literal("tool_call_result"),
  payload: z.object({
    tool_name: z.string().min(1),
    success: z.boolean(),
    output: z.unknown().optional(),
  }),
})

const artifactTableEventSchema = baseAgentEventSchema.extend({
  type: z.literal("artifact_table"),
  payload: z.object({
    artifact: artifactSchema,
  }),
})

const artifactPlotEventSchema = baseAgentEventSchema.extend({
  type: z.literal("artifact_plot"),
  payload: z.object({
    artifact: artifactSchema,
  }),
})

const finalAnswerEventSchema = baseAgentEventSchema.extend({
  type: z.literal("final_answer"),
  payload: z.object({
    answer: z.string(),
    artifact_ids: z.array(z.string()),
  }),
})

const errorEventSchema = baseAgentEventSchema.extend({
  type: z.literal("error"),
  payload: z.object({
    message: z.string().min(1),
    code: z.string().nullable().optional(),
    retryable: z.boolean(),
  }),
})

export const agentEventSchema = z.discriminatedUnion("type", [
  thinkingStartEventSchema,
  thinkingDeltaEventSchema,
  thinkingEndEventSchema,
  toolCallStartEventSchema,
  toolCallResultEventSchema,
  artifactTableEventSchema,
  artifactPlotEventSchema,
  finalAnswerEventSchema,
  errorEventSchema,
])

export type Artifact = z.infer<typeof artifactSchema>
export type ArtifactPayload = z.infer<typeof artifactTableEventSchema.shape.payload>
export type BaseAgentEvent = z.infer<typeof baseAgentEventSchema> & { type: AgentEventType }
export type ThinkingStartEvent = z.infer<typeof thinkingStartEventSchema>
export type ThinkingDeltaEvent = z.infer<typeof thinkingDeltaEventSchema>
export type ThinkingEndEvent = z.infer<typeof thinkingEndEventSchema>
export type ToolCallStartEvent = z.infer<typeof toolCallStartEventSchema>
export type ToolCallResultEvent = z.infer<typeof toolCallResultEventSchema>
export type ArtifactTableEvent = z.infer<typeof artifactTableEventSchema>
export type ArtifactPlotEvent = z.infer<typeof artifactPlotEventSchema>
export type FinalAnswerEvent = z.infer<typeof finalAnswerEventSchema>
export type ErrorEvent = z.infer<typeof errorEventSchema>
export type AgentEvent = z.infer<typeof agentEventSchema>

export function parseAgentEvent(value: unknown): AgentEvent {
  const parsed = agentEventSchema.safeParse(value)

  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const where = issue?.path.length ? issue.path.join(".") : "event"
    throw new Error(
      `Invalid agent event at '${where}': ${issue?.message ?? "unknown validation error"}`,
    )
  }

  return parsed.data
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`)
}
