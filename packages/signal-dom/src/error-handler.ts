import type { Instance } from "./instance"

function getErrorBoundary(boundary: Instance | null): Instance | null {
  let current = boundary

  while (current !== null && !current.isMounted) {
    current = current.context.errorBoundary
  }

  return current
}

function captureError(boundary: Instance | null, error: unknown): boolean {
  const current = getErrorBoundary(boundary)

  if (current === null) {
    return false
  }

  current.boundary.error = { value: error }
  current.boundary.renderedVersion = current.boundary.retryVersion
  current.requestRender()

  return true
}

export { captureError, getErrorBoundary }
