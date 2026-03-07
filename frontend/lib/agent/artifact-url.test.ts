import { describe, expect, it } from "vitest"

import { toApiArtifactUrl } from "./artifact-url"

describe("toApiArtifactUrl", () => {
  it("returns null for undefined url", () => {
    expect(toApiArtifactUrl(undefined)).toBeNull()
  })

  it("encodes and maps backend artifact path to frontend API route", () => {
    expect(toApiArtifactUrl("/output/report.csv")).toBe(
      "/api/artifact-file?url=%2Foutput%2Freport.csv",
    )
  })

  it("encodes absolute url values", () => {
    expect(toApiArtifactUrl("https://example.com/output/file.html?x=1")).toBe(
      "/api/artifact-file?url=https%3A%2F%2Fexample.com%2Foutput%2Ffile.html%3Fx%3D1",
    )
  })
})
