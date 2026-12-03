import type { Component, Node } from "./node"

interface SuspenseBoundaryProps {
  readonly children?: Node
  readonly fallback: Node
}

interface ErrorBoundaryProps {
  readonly children?: Node
  readonly fallback: Node | ((props: ErrorBoundaryFallbackProps) => Node)
}

interface ErrorBoundaryFallbackProps {
  /** The value thrown by the failed content. */
  readonly error: unknown
  /** Schedules another attempt to render the failed content. */
  readonly reset: VoidFunction
}

/**
 * Shows fallback while its content reads pending promises with use().
 * Nested boundaries reveal independently. Previously committed content retains
 * its refs and effects while hidden; unfinished attempts do not run effects.
 */
const SuspenseBoundary: Component<SuspenseBoundaryProps> = ({ children }) => children

/**
 * Shows fallback for descendant render and effect errors, including rejected
 * promises read with use(). Changed child inputs or signal dependencies from a
 * failed render attempt retry the content automatically.
 * A fallback render callback receives the thrown value and a reset function.
 * Enclosing boundaries handle fallback errors and render-phase suspensions.
 * A fallback rendered to recover from a DOM commit error must return without suspending.
 */
const ErrorBoundary: Component<ErrorBoundaryProps> = ({ children }) => children

export type { ErrorBoundaryFallbackProps, ErrorBoundaryProps, SuspenseBoundaryProps }
export { ErrorBoundary, SuspenseBoundary }
