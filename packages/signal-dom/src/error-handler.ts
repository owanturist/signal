import type { Instance } from "./instance"

type ErrorHandler = (error: unknown) => boolean

function captureError(boundary: Instance | null, error: unknown): boolean {
  let current = boundary

  while (current !== null && !current.isMounted) {
    current = current.context.errorBoundary
  }

  if (current === null) {
    return false
  }

  current.boundary.error = { value: error }
  current.boundary.renderedVersion = current.boundary.retryVersion
  current.requestRender()

  return true
}

export type { ErrorHandler }
export { captureError }
