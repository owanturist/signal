import type { Child, ComponentVNode } from "./node"

/**
 * Creates a component node from whatever arguments the component's render function takes.
 */
type Component<TArgs extends Array<unknown>> = (...args: TArgs) => ComponentVNode

/**
 * Defines a component from a render function with any parameters, or none.
 * The render function runs again whenever a signal it reads changes,
 * and it can call `use*` creators anywhere: in branches, after an early return, or in loops.
 */
function component<TArgs extends Array<unknown>>(
  render: (...args: TArgs) => Child,
): Component<TArgs> {
  const create: Component<TArgs> = (...args) => ({
    kind: "component",
    type: create,
    key: undefined,
    render: () => render(...args),
  })

  return create
}

export type { Component }
export { component }
