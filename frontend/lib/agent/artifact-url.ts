export function toApiArtifactUrl(url: string | undefined): string | null {
  if (!url) {
    return null
  }

  return `/api/artifact-file?url=${encodeURIComponent(url)}`
}
