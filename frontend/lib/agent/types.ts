import type { AgentEvent, ArtifactKind, ArtifactPayload, ProtocolVersion } from "@/lib/agent/events"

export type RunStatus = "idle" | "running" | "completed" | "cancelled" | "error"

export interface ToolCallViewModel {
  id: string
  name: string
  arguments: Record<string, unknown>
  status: "running" | "success" | "error"
  output?: unknown
}

interface ArtifactViewModelBase {
  id: string
  kind: ArtifactKind
  title: string
  mimeType: string
  sourceTool: string
  createdAt: string
  url?: string
}

export interface TableArtifactViewModel extends ArtifactViewModelBase {
  kind: "table"
  rows: Record<string, unknown>[]
}

export interface PlotArtifactViewModel extends ArtifactViewModelBase {
  kind: "plot"
  plotSpec?: Record<string, unknown>
}

export interface FileArtifactViewModel extends ArtifactViewModelBase {
  kind: "file"
  filePreview?: string
}

export type ArtifactViewModel =
  | TableArtifactViewModel
  | PlotArtifactViewModel
  | FileArtifactViewModel

export interface AgentRunState {
  runId: string | null
  prompt: string
  status: RunStatus
  protocolVersion: ProtocolVersion
  thinking: string
  toolCalls: ToolCallViewModel[]
  artifacts: ArtifactViewModel[]
  finalAnswer?: string
  error?: string
  events: AgentEvent[]
}

export interface ReplayOptions {
  delayMs?: number
  runId?: string
}

export function normalizeArtifactToViewModel(payload: ArtifactPayload): ArtifactViewModel {
  const artifact = payload.artifact

  switch (artifact.kind) {
    case "table": {
      const rows = asRowArray(artifact.inline_data)
      return {
        id: artifact.artifact_id,
        kind: "table",
        title: artifact.title,
        mimeType: artifact.mime_type,
        sourceTool: artifact.source_tool,
        createdAt: artifact.created_at,
        url: artifact.url ?? undefined,
        rows,
      }
    }
    case "plot": {
      return {
        id: artifact.artifact_id,
        kind: "plot",
        title: artifact.title,
        mimeType: artifact.mime_type,
        sourceTool: artifact.source_tool,
        createdAt: artifact.created_at,
        url: artifact.url ?? undefined,
        plotSpec: asObject(artifact.inline_data),
      }
    }
    case "file": {
      return {
        id: artifact.artifact_id,
        kind: "file",
        title: artifact.title,
        mimeType: artifact.mime_type,
        sourceTool: artifact.source_tool,
        createdAt: artifact.created_at,
        url: artifact.url ?? undefined,
        filePreview: typeof artifact.inline_data === "string" ? artifact.inline_data : undefined,
      }
    }
    default: {
      return assertNever(artifact.kind)
    }
  }
}

function asObject(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return undefined
    }
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined
  }
  return value as Record<string, unknown>
}

function asRowArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value
      .filter((row) => row && typeof row === "object" && !Array.isArray(row))
      .map((row) => row as Record<string, unknown>)
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return []
  }

  const record = value as Record<string, unknown>
  const columns = record.columns
  const rows = record.rows

  if (
    !Array.isArray(columns) ||
    !Array.isArray(rows) ||
    !columns.every((col) => typeof col === "string")
  ) {
    return []
  }

  return rows
    .map((row) => {
      if (row && typeof row === "object" && !Array.isArray(row)) {
        return row as Record<string, unknown>
      }

      if (Array.isArray(row)) {
        const normalized: Record<string, unknown> = {}
        columns.forEach((column, index) => {
          normalized[column] = row[index]
        })
        return normalized
      }

      return null
    })
    .filter((row): row is Record<string, unknown> => row !== null)
}

function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`)
}
