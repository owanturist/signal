# `@owanturist/signal-dom` (prototype)

A private DOM rendering runtime built on [`@owanturist/signal`](../signal). Components re-render when their signals change, and hooks can be called in branches, after early returns, and in loops.

The prototype renders a plain node tree. A build transform supplies hook identities; a DOM renderer and JSX are planned.

## Hook identities

Enable automatic identities in Vite (and Vitest):

```ts
import { signalDomHooks } from "@owanturist/signal-dom/vite"

export default {
  plugins: [signalDomHooks()],
}
```

Import built-in hooks directly from `@owanturist/signal-dom`; named aliases and namespace imports work. The compiler supplies identities and scopes calls to custom helpers named `use*`, including imported helpers. Compile both helper definitions and their callers. Helper scopes don't key returned nodes; loops still need `key(itemId, fn)`.

Hooks require the compiler; explicit identities are not supported. Development ids include the project-relative file and source location; production ids use a short module hash and call-site number. Compiler errors retain source locations in both modes. Vite selects the format automatically and accepts `include` and `exclude` filters; other tools can use `transformHooks` from `@owanturist/signal-dom/compiler` with `production: true` for compact ids. Optional helper calls and helper calls through `super` currently produce compiler errors.

## Current API

```ts
import { Signal } from "@owanturist/signal"
import { button, component, mount, read, useRef } from "@owanturist/signal-dom"

const Counter = component((label: string) => {
  const count = useRef(() => Signal(0))

  return button(
    { onClick: () => count.write((value) => value + 1) },
    [label, ": ", read(count)],
  )
})

const root = mount(Counter("count"))

root.tree() // current output as a plain snapshot
root.flush() // settle this root's pending renders and effects
root.unmount()
```

Define components once. Calling the resulting function creates a node; its render function runs only when that node is included in the rendered output. Creating a new component definition during render changes its identity and causes remounts.

## Behavior and decisions

- **Use virtual DOM.** Build on the existing reconciler to preserve ordinary JavaScript branches, loops, and helpers. Revisit compiled direct DOM updates only if measurements justify the added complexity.
- **Identify hooks by call site, scope, and type.** The compiler supplies call-site ids and helper scopes. Repeating one hook call site within the same scope during a render throws.
- **Hook lifetimes follow committed renders.** Skipping a hook drops its retained value or cleans up its effect. Calling it again starts a fresh lifetime. Declare a hook before a branch or early return when its value should survive that branch becoming inactive.
- **Refs retain values directly.** `useRef(initial)` returns the initial value, without an object wrapper. A function is a lazy initializer called once per lifetime with an untracked monitor. To retain a function, return it from an initializer. Use signals for values that should trigger rendering.
- **Keys cover hooks and children.** `key(id, fn)` scopes hooks inside `fn` and keys the node it returns; the outermost key wins. Use item keys in loops. Unkeyed children are matched by their index among siblings of the same type. For repeated children of one type, retained values stay at their positions when items reorder.
- **Each mount is independent.** Its renders and effect re-runs batch into a microtask. `root.flush()` settles only that root, and unmounting cancels its pending work. Shared signals can schedule multiple roots without coupling their queues.
- **Renders commit synchronously.** There are no interruptible or discarded renders. Children currently re-render with their parent; memoization is not implemented.

### Reads and effects

`read(signal)` tracks the rendering component or running effect. Reads in ref initializers, cleanup, event handlers, and other code are untracked. Tracking lasts only for the synchronous call; promises, timers, and code after `await` read untracked.

`read((monitor) => result)` supplies the same contextual monitor for custom readers or multiple reads. Use `untracked(signal)` or `untracked((monitor) => result)` from the signal package to explicitly bypass tracking.

`useEffect(listener, dependencies?)` runs after its first commit. Explicit dependencies are compared by length and `Object.is`; their number can change. `[]` skips render-driven re-runs, while omitted dependencies or `undefined` request a run after every render.

Listeners receive no arguments; signals read with `read()` can also trigger re-runs, independently of the array. Each run replaces those subscriptions and uses the latest render's closure. Pending renders settle before effect re-runs, and cleanup runs before a re-run, when the hook becomes inactive, or on unmount.

The [tests](./tests) cover these contracts.

## Roadmap

1. **DOM renderer.** Extend virtual DOM reconciliation to create, update, remove, and reorder actual DOM nodes, including props and event handlers. Keep snapshots available for tests.
2. **JSX as the primary authoring API.** Keep the current function API for the prototype. Later, lead examples and documentation with JSX. Its runtime will create component nodes from plain render functions receiving props, so `component(render)` is no longer required. Node creation must remain separate from rendering, with the same hook lifetimes and root isolation.

## Open questions

- Improve loop detection so large batches of independent updates do not hit a total-run cap.
- Memoization, fragments, context, error boundaries, and interruptible renders.
- Effect re-run ordering and tracking implicit signal conversions such as `String(signal)`.
