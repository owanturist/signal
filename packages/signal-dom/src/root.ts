import type { DomScope } from "./dom"
import type { Rendered } from "./rendered"
import type { Scheduler } from "./scheduler"

const ROOT_STATE = Symbol("Root state")

interface Root {
  readonly [ROOT_STATE]: {
    readonly scheduler: Scheduler
    rendered: Rendered
    scope: DomScope | null | undefined
  }
  readonly unmount: VoidFunction
}

export type { Root }
export { ROOT_STATE }
