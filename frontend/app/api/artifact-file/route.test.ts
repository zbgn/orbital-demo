import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "./route"

describe("GET /api/artifact-file", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("returns 400 when url query parameter is missing", async () => {
    const request = {
      nextUrl: new URL("http://localhost/api/artifact-file"),
    } as Parameters<typeof GET>[0]

    const response = await GET(request)

    expect(response.status).toBe(400)
    await expect(response.text()).resolves.toContain("Missing 'url'")
  })

  it("returns 400 for unsupported protocols", async () => {
    const request = {
      nextUrl: new URL("http://localhost/api/artifact-file?url=javascript:alert(1)"),
    } as Parameters<typeof GET>[0]

    const response = await GET(request)

    expect(response.status).toBe(400)
    await expect(response.text()).resolves.toContain("Invalid artifact URL")
  })

  it("proxies relative artifact paths to backend internal base url", async () => {
    const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>(async () => {
      return new Response("a,b\n1,2", {
        status: 200,
        headers: {
          "content-type": "text/csv",
          "cache-control": "no-store",
        },
      })
    })

    vi.stubGlobal("fetch", fetchMock)

    const request = {
      nextUrl: new URL(
        "http://localhost/api/artifact-file?url=%2Foutput%2Faverage_car_price_by_brand_and_year.csv",
      ),
    } as Parameters<typeof GET>[0]

    const response = await GET(request)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://backend:8000/output/average_car_price_by_brand_and_year.csv",
    )
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/csv")
    await expect(response.text()).resolves.toContain("a,b")
  })

  it("returns 502 when upstream response body is missing", async () => {
    const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>(async () => {
      return new Response(null, { status: 200 })
    })

    vi.stubGlobal("fetch", fetchMock)

    const request = {
      nextUrl: new URL("http://localhost/api/artifact-file?url=%2Foutput%2Fempty.csv"),
    } as Parameters<typeof GET>[0]

    const response = await GET(request)

    expect(response.status).toBe(502)
    await expect(response.text()).resolves.toContain("body unavailable")
  })
})
