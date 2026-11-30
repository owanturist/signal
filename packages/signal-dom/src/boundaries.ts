import type { Child } from "./node"

interface SuspenseBoundaryProps {
  readonly children?: Child
  readonly fallback: Child
}

interface ErrorBoundaryProps {
  readonly children?: Child
  readonly fallback: Child
}

/**
 * Shows fallback while its content reads pending promises with use().
 * Nested boundaries reveal independently. Previously committed content retains
 * its refs and effects while hidden; unfinished attempts do not run effects.
 */
const SuspenseBoundary = ({ children }: SuspenseBoundaryProps): Child => children

/**
 * Shows fallback for descendant render and effect errors, including rejected
 * promises read with use(). Changed child inputs or signal dependencies from a
 * failed render attempt retry the content automatically.
 * Errors or suspensions in fallback are handled by enclosing boundaries.
 */
const ErrorBoundary = ({ children }: ErrorBoundaryProps): Child => children

export type { ErrorBoundaryProps, SuspenseBoundaryProps }
export { ErrorBoundary, SuspenseBoundary }
