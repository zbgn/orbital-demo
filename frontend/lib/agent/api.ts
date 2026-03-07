import { type AgentEvent, parseAgentEvent } from "@/lib/agent/events"

interface StreamAgentRunOptions {
  question: string
  signal: AbortSignal
  onEvent: (event: AgentEvent) => void
}

interface ReplayRunOptions {
  events: AgentEvent[]
  signal: AbortSignal
  delayMs?: number
  onEvent: (event: AgentEvent) => void
}

const DEFAULT_BASE_URL = "http://localhost:8000"

function getAgentApiBaseUrl() {
  // In server/container contexts, prefer an internal service URL.
  if (typeof window === "undefined") {
    return (
      process.env.AGENT_API_INTERNAL_BASE_URL ??
      process.env.NEXT_PUBLIC_AGENT_API_BASE_URL ??
      DEFAULT_BASE_URL
    )
  }

  return process.env.NEXT_PUBLIC_AGENT_API_BASE_URL ?? DEFAULT_BASE_URL
}

export async function streamAgentRun(options: StreamAgentRunOptions): Promise<void> {
  const baseUrl = getAgentApiBaseUrl()
  const response = await fetch(`${baseUrl}/agent/run`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ question: options.question }),
    signal: options.signal,
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(body || `Agent stream failed (${response.status})`)
  }

  if (!response.body) {
    throw new Error("Streaming response body is not available")
  }

  await consumeSseResponse(response.body, options.onEvent, options.signal)
}

export async function replayAgentEvents(options: ReplayRunOptions): Promise<void> {
  const delayMs = options.delayMs ?? 140

  for (const event of options.events) {
    if (options.signal.aborted) {
      throw abortError()
    }

    options.onEvent(event)
    await sleep(delayMs, options.signal)
  }
}

async function consumeSseResponse(
  stream: ReadableStream<Uint8Array>,
  onEvent: (event: AgentEvent) => void,
  signal: AbortSignal,
) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  try {
    while (true) {
      if (signal.aborted) {
        throw abortError()
      }

      const { done, value } = await reader.read()

      if (done) {
        buffer += decoder.decode()
        flushBuffer(buffer, onEvent)
        break
      }

      buffer += decoder.decode(value, { stream: true })
      const [nextBuffer, blocks] = splitSseBlocks(buffer)
      buffer = nextBuffer

      for (const block of blocks) {
        emitBlock(block, onEvent)
      }
    }
  } finally {
    reader.releaseLock()
  }
}

function splitSseBlocks(input: string): [string, string[]] {
  const normalized = input.replaceAll("\r", "")
  const blocks = normalized.split("\n\n")
  const pending = blocks.pop() ?? ""
  return [pending, blocks]
}

function flushBuffer(input: string, onEvent: (event: AgentEvent) => void) {
  const trimmed = input.trim()
  if (!trimmed) {
    return
  }
  emitBlock(trimmed, onEvent)
}

function emitBlock(block: string, onEvent: (event: AgentEvent) => void) {
  const lines = block.split("\n")
  let eventName = "message"
  const dataLines: string[] = []

  for (const line of lines) {
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim()
    }

    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart())
    }
  }

  if (eventName !== "message" || dataLines.length === 0) {
    return
  }

  const raw = dataLines.join("\n")
  const parsed = parseAgentEvent(JSON.parse(raw))
  onEvent(parsed)
}

function abortError(): DOMException {
  return new DOMException("The stream was cancelled", "AbortError")
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, ms)

    const onAbort = () => {
      clearTimeout(id)
      reject(abortError())
    }

    signal.addEventListener("abort", onAbort, { once: true })
  })
}
