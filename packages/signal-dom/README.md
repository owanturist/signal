# `@owanturist/signal-dom` (prototype)

A private DOM rendering runtime built on [`@owanturist/signal`](../signal). Components re-render when their signals change, and hooks can be called in branches, after early returns, and in loops.

The prototype renders browser DOM or plain snapshots. JSX creates virtual nodes, and a build transform supplies hook identities.

## Setup

Enable automatic hook identities in Vite (and Vitest):

```ts
import { signalDomHooks } from "@owanturist/signal-dom/vite"

export default {
  plugins: [signalDomHooks()],
}
```

Configure TypeScript's automatic JSX runtime:

```json
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "@owanturist/signal-dom"
  }
}
```

Vite reads this configuration when compiling `.tsx` files.

Import built-in hooks directly from `@owanturist/signal-dom`; named aliases and namespace imports work. The compiler supplies identities and scopes calls to custom helpers named `use*`, including imported helpers. Compile both helper definitions and their callers. Helper scopes don't key returned nodes; loops still need `keyed(itemId, fn)`.

Hooks require the compiler; explicit identities are not supported. Development ids include the project-relative file and source location; production ids use a short module hash and call-site number. Compiler errors retain source locations in both modes. Vite selects the format automatically and accepts `include` and `exclude` filters; other tools can use `transformHooks` from `@owanturist/signal-dom/compiler` with `production: true` for compact ids. Optional helper calls and helper calls through `super` currently produce compiler errors.

## Current API

```tsx
import { Signal } from "@owanturist/signal"
import {
  keyed,
  mount,
  read,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))
  const running = useRef(() => Signal(false))

  if (read(running)) {
    useEffect(() => {
      const timer = setInterval(() => count.write((value) => value + 1), 1000)

      return () => clearInterval(timer)
    }, [])
  }

  return (
    <button
      type="button"
      onClick={() => running.write((value) => !value)}
      aria-pressed={running}
    >
      {label}: {read(count)}
    </button>
  )
}

const App = () => {
  const labels = useRef(() => Signal(["first", "second"]))

  return (
    <div>
      <button
        type="button"
        onClick={() => labels.write((values) => [...values].reverse())}
      >
        reverse
      </button>
      {read(labels).map((label) => keyed(label, () => <Counter label={label} />))}
    </div>
  )
}

const root = mount(<App />, document.body)

root.unmount()
```

Click a counter to start or pause it. The conditional effect starts its timer and cleans it up when paused or unmounted. `keyed` preserves each counter's state and active effect when the list reverses.

Define components once as ordinary functions receiving props. JSX or `h(Counter, { label: "count" })` creates a node; the renderer calls the function only when that node is included in the output. Creating a new component definition during render changes its identity and causes remounts.

Children are passed through `props.children`. Fragments (`<>...</>`) and nested arrays group children without adding an HTML element. Use `keyed(id, fn)` to identify sibling nodes and scope hooks called inside its callback. A prop named `key` is an ordinary prop and does not assign node identity.

`mount(node, container)` owns the container's children, replacing existing content and unmounting any previous root there. Elements, shadow roots, and document fragments are supported. Omitting the container renders snapshots without accessing the DOM. `root.unmount()` removes rendered nodes, listeners, and refs.

For tests, `act(root, () => count.write(1))` runs an action and settles that root's pending renders, bindings, and effects before returning. Await `act(root, async () => { ... })` for asynchronous actions; only work awaited by the callback is included. Awaited `user-event` interactions do not need an extra `act` wrapper. Import `snapshot(root)` to copy the current output. Both helpers are tree-shaken when unused; mounted roots expose only `unmount()`. Production updates flush automatically in a microtask.

Props use DOM properties and attributes, including `class`/`className`, `for`/`htmlFor`, and `data-*`/`aria-*`. `onClick`, `onInput`, and other `on*` handlers receive native events; a `Capture` suffix enables capture. Updating a handler keeps its DOM listener attached and replaces only the callback. Controlled `value`, `checked`, and `selected` are restored on each render.

DOM attributes and properties also accept readable signals directly, such as `<input value={name} />` or `aria-pressed={running}` above. Signal changes update only the bound DOM prop, without re-rendering the component, through the owning root's queue before effects run. Replacing or removing a binding, or unmounting its element, disconnects its subscription. Bindings are one-way; use event handlers to write user edits back. Component props receive signals unchanged, and `ref` and event handlers keep their own meaning.

`style` accepts CSS text or an object. Numeric lengths use `px`; unitless properties and CSS custom properties retain raw numbers. `ref` accepts a writable signal, which receives the element before effects run and `null` when detached. SVG elements and HTML inside `foreignObject` use their respective namespaces.

## Behavior and decisions

- **Use virtual DOM.** Build on the existing reconciler to preserve ordinary JavaScript branches, loops, and helpers. Revisit compiled direct DOM updates only if measurements justify the added complexity.
- **Identify hooks by call site, scope, and type.** The compiler supplies call-site ids and helper scopes. Repeating one hook call site within the same scope during a render throws.
- **Hook lifetimes follow committed renders.** Skipping a hook drops its retained value or cleans up its effect. Calling it again starts a fresh lifetime. Declare a hook before a branch or early return when its value should survive that branch becoming inactive.
- **Refs retain values directly.** `useRef(initial)` returns the initial value, without an object wrapper. A function is a lazy initializer called once per lifetime with an untracked monitor. To retain a function, return it from an initializer. Use signals for values that should trigger rendering.
- **Keys cover hooks and children.** `keyed(id, fn)` scopes hooks inside `fn` and keys the node it returns; the outermost key wins. Use item keys in loops. Unkeyed children are matched by their index among siblings of the same type. For repeated children of one type, retained values stay at their positions when items reorder.
- **Each mount is independent.** Its renders and effect re-runs batch into a microtask. A synchronous `act(root, fn)` settles only that root, and unmounting cancels its pending work. Shared signals can schedule multiple roots without coupling their queues.
- **Renders commit synchronously.** There are no interruptible or discarded renders. Children currently re-render with their parent; memoization is not implemented.

### Reads and effects

`read(signal)` tracks the rendering component or running effect. Reads in ref initializers, cleanup, event handlers, and other code are untracked. Tracking lasts only for the synchronous call; promises, timers, and code after `await` read untracked.

`read((monitor) => result)` supplies the same contextual monitor for custom readers or multiple reads. Use `untracked(signal)` or `untracked((monitor) => result)` from the signal package to explicitly bypass tracking.

`useEffect(listener, dependencies?)` first runs synchronously after the complete rendered tree has updated the DOM and assigned refs, children before parents. Explicit dependencies are compared by length and `Object.is`; their number can change. `[]` skips render-driven re-runs, while omitted dependencies or `undefined` request a run after every render.

Listeners receive no arguments; signals read with `read()` can also trigger re-runs, independently of the array. Each run replaces those subscriptions and uses the latest render's closure. Pending renders settle before effect re-runs, and cleanup runs before a re-run, when the hook becomes inactive, or on unmount.

The [tests](./tests) cover these contracts. DOM tests use Testing Library queries and `user-event` for interactions.

## Roadmap

**Typed DOM props.** Add element-specific attribute and property definitions accepting `Bindable<T> = T | ReadableSignal<T>` so TypeScript checks signal value types.

## Open questions

- Improve loop detection so large batches of independent updates do not hit a total-run cap.
- Memoization, context, error boundaries, and interruptible renders.
- Effect re-run ordering and tracking implicit signal conversions such as `String(signal)`.
