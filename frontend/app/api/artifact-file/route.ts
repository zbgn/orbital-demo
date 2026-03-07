import type { NextRequest } from "next/server"

const INTERNAL_BASE_URL = process.env.AGENT_API_INTERNAL_BASE_URL ?? "http://backend:8000"

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url")
  if (!rawUrl) {
    return new Response("Missing 'url' query parameter", { status: 400 })
  }

  const targetUrl = resolveTargetUrl(rawUrl)
  if (!targetUrl) {
    return new Response("Invalid artifact URL", { status: 400 })
  }

  const upstream = await fetch(targetUrl, {
    method: "GET",
    cache: "no-store",
  })

  if (!upstream.body) {
    return new Response("Artifact response body unavailable", { status: 502 })
  }

  const headers = new Headers()
  copyHeaderIfExists(upstream.headers, headers, "content-type")
  copyHeaderIfExists(upstream.headers, headers, "content-disposition")
  copyHeaderIfExists(upstream.headers, headers, "cache-control")

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  })
}

function resolveTargetUrl(input: string): string | null {
  if (input.startsWith("/")) {
    return `${INTERNAL_BASE_URL}${input}`
  }

  try {
    const parsed = new URL(input)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

function copyHeaderIfExists(source: Headers, target: Headers, name: string) {
  const value = source.get(name)
  if (value) {
    target.set(name, value)
  }
}
