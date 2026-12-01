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

Import built-in hooks directly from `@owanturist/signal-dom`; named aliases and namespace imports work. The compiler supplies identities and scopes calls to custom hooks named `use*`, including imported hooks. Compile both hook definitions and their callers. Custom hook scopes don't key returned nodes; loops still need `keyed(itemId, fn)`.

`useRef` and `useEffect` require the compiler; explicit identities are not supported. Development ids include the project-relative file and source location; production ids use a short module hash and call-site number. Compiler errors retain source locations in both modes. Vite selects the format automatically and accepts `include` and `exclude` filters; other tools can use `transformHooks` from `@owanturist/signal-dom/compiler` with `production: true` for compact ids. Optional custom hook calls and custom hook calls through `super` currently produce compiler errors.

For Biome, use an override for files using signal-dom. Adjust `includes` to match your project's paths:

```json
{
  "overrides": [
    {
      "includes": ["src/**/*.{ts,tsx}"],
      "linter": {
        "rules": {
          "correctness": {
            "useHookAtTopLevel": "off",
            "useJsxKeyInIterable": "off",
            "useExhaustiveDependencies": {
              "level": "error",
              "options": {
                "reportUnnecessaryDependencies": true,
                "hooks": [
                  { "name": "useEffect", "closureIndex": 0, "dependenciesIndex": 1 },
                  { "name": "useRef", "stableResult": true }
                ]
              }
            }
          }
        }
      }
    }
  ]
}
```

`useRef` returns a stable value for its active lifetime, so effects can capture it without listing it as a dependency. Changing props and values read during render still need dependencies. Signals read through `use` inside the effect are tracked independently. The top-level and iterable-key rules are disabled because hooks can be conditional and loops use `keyed`.

## Current API

```tsx
import { Signal } from "@owanturist/signal"
import {
  keyed,
  mount,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))
  const running = useRef(() => Signal(false))

  if (use(running)) {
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
      {label}: {count}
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
      {use(labels).map((label) => keyed(label, () => <Counter label={label} />))}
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

`style` accepts CSS text or an object. Numeric lengths use `px`; unitless properties and CSS custom properties retain raw numbers. SVG elements and HTML inside `foreignObject` use their respective namespaces.

An element's `ref` accepts a callback or a writable signal. Callbacks receive the DOM element as their first argument before effects run, and `null` when detached or replaced. Passing a signal is shorthand for a callback that writes the received value into it. Reusing the same ref skips reassignment on re-render; changing it clears the old ref before assigning the new one. Signal reads through `use` in ref callbacks are untracked, and JSX infers the element type for built-in tags. Custom components receive `ref` as an ordinary prop.

### Signals first, updates stay local

Signals are first class inputs to rendering. Pass them directly as children or DOM attributes and properties to keep updates focused on the affected region or property:

```tsx
import { Signal } from "@owanturist/signal"

const count = Signal(0)

const Counter = () => (
  <button
    type="button"
    data-count={count}
    onClick={() => count.write((value) => value + 1)}
  >
    Count: {count}
  </button>
)
```

Clicking the button increments `count`, updating both its text and `data-count` attribute without re-rendering `Counter`. The same signal supplies both rendered values and accepts writes from the handler, without a `use` call. Updates batch through the owning root's queue before effects run, and subscriptions are disconnected when their rendered region or binding is replaced or removed.

Signal children can contain any child, including nodes, arrays, empty values, and other signals, and components can return signals directly. Use `use(signal)` when the component's rendering logic needs the value, such as for a branch or a `.map()` call.

DOM bindings are one-way; input edits need an event handler to write back to the signal. Component props receive signals unchanged, and `ref` and event handlers keep their own meaning.

## Behavior and decisions

- **Use virtual DOM.** Build on the existing reconciler to preserve ordinary JavaScript branches, loops, and helpers. Revisit compiled direct DOM updates only if measurements justify the added complexity.
- **Identify hooks by call site, scope, and type.** The compiler supplies call-site ids and custom hook scopes. Repeating one hook call site within the same scope during a render throws.
- **Hook lifetimes follow committed renders.** Skipping a hook drops its retained value or cleans up its effect. Calling it again starts a fresh lifetime. Declare a hook before a branch or early return when its value should survive that branch becoming inactive.
- **Refs retain values directly.** `useRef(initial)` returns the initial value, without an object wrapper. A function is a lazy initializer called once per lifetime with an untracked monitor. To retain a function, return it from an initializer. Use signals for values that should trigger rendering.
- **Keys cover hooks and children.** `keyed(id, fn)` scopes hooks inside `fn` and keys the node it returns; the outermost key wins. Use item keys in loops. Unkeyed children are matched by their index among siblings of the same type. For repeated children of one type, retained values stay at their positions when items reorder.
- **Each mount is independent.** Its renders and effect re-runs batch into a microtask. A synchronous `act(root, fn)` settles only that root, and unmounting cancels its pending work. Shared signals can schedule multiple roots without coupling their queues.
- **Prepare before committing.** Component functions run synchronously. The renderer prepares their output before changing DOM or committed hooks; suspended attempts are discarded. Replacement ref initializers run during preparation, before the previous component's cleanup. Children currently re-render with their parent; memoization is not implemented.

### Signals and effects

`use(signal)` returns the signal's value and tracks the rendering component or running effect. Signal reads in ref initializers, cleanup, event handlers, and other code are untracked. Tracking lasts only for the synchronous call; signal reads in promise callbacks, timers, and code after `await` are untracked. Reading a signal that holds a promise returns that promise; use it separately during render to suspend.

`use((monitor) => result)` supplies the same contextual monitor for custom readers or multiple reads. Use `untracked(signal)` or `untracked((monitor) => result)` from the signal package to explicitly bypass tracking.

`useEffect(listener, dependencies?)` first runs synchronously after the complete rendered tree has updated the DOM and assigned refs, children before parents. Explicit dependencies are compared by length and `Object.is`; their number can change. `[]` skips render-driven re-runs, while omitted dependencies or `undefined` request a run after every render.

Listeners receive no arguments; signals read with `use(signal)` can also trigger re-runs, independently of the array. Each run replaces those subscriptions and uses the latest render's closure. Pending renders settle before effect re-runs, and cleanup runs before a re-run, when the hook becomes inactive, or on unmount.

### Promises and boundaries

`use(promise)` reads a promise during synchronous rendering. It returns fulfilled values, suspends on pending promises, and throws rejection reasons. It can appear in branches and loops and does not require the compiler. The caller owns promise creation, caching, invalidation, and retries; provide the same promise across render attempts. A cached `import()` promise works the same way and returns the module containing the component.

Externally tracked promises can expose `status: "fulfilled"` with `value`, or `status: "rejected"` with `reason`, to be read immediately on their first render. Ordinary mutable promises receive `status: "pending"` when first read, followed by `"fulfilled"` with `value` or `"rejected"` with `reason` when they settle. Existing string statuses remain owned by their provider.

```tsx
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"

const UserName = ({ user }: { user: Promise<{ name: string }> }) => (
  <h1>{use(user).name}</h1>
)

const UserPage = ({ user }: { user: Promise<{ name: string }> }) => (
  <ErrorBoundary fallback={<p>Could not load the user.</p>}>
    <SuspenseBoundary fallback={<p>Loading…</p>}>
      <UserName user={user} />
    </SuspenseBoundary>
  </ErrorBoundary>
)
```

`lazy(loader, exportName?)` defines a component loaded on its first render. Define it once, outside rendering; all its instances share the cached promise, including across roots and remounts. It selects the module's `default` export unless an export name is supplied. TypeScript checks the selected export is a component and infers its props; props and children are forwarded.

```tsx
import { ErrorBoundary, SuspenseBoundary, lazy } from "@owanturist/signal-dom"

const SettingsPanel = lazy(() => import("./Settings"))
// For a named export instead:
const ProfilePanel = lazy(() => import("./Profile"), "Profile")

const App = () => (
  <ErrorBoundary fallback={<p>Could not load settings.</p>}>
    <SuspenseBoundary fallback={<p>Loading settings…</p>}>
      <SettingsPanel />
    </SuspenseBoundary>
  </ErrorBoundary>
)
```

`SuspenseBoundary` (also exported as `Suspense`) displays its fallback until its content is ready. Siblings reveal together; nested boundaries reveal independently. Retries render from the beginning. An initial suspended attempt retains no hook values and runs no effects. Previously committed content is detached while the fallback is visible, retaining its DOM nodes, refs, and running effects with their committed callbacks. Conditional hook cleanup happens only when a successful retry commits, or on unmount. Signal changes and promise settlement retry the enclosing boundary tree.

`ErrorBoundary` handles descendant render, DOM commit, and effect errors, including ref assignments and signal-bound property updates. Its fallback is a renderable child. Changed child props or children, and changes to signals read during a failed render, automatically retry the content. A successful retry replaces the fallback; a pending promise reaches `SuspenseBoundary`; another failure keeps the fallback visible. Updates used only by the fallback do not retry unchanged failed content. Errors and suspensions in a fallback go to enclosing boundaries. Event handlers and unrelated asynchronous work remain the caller's responsibility.

Do not swallow `use()` suspension in `try/catch`; recover with a promise's `.catch()` before passing it to `use()`, or use an error boundary.

The [tests](./tests) cover these contracts. DOM tests use Testing Library queries and `user-event` for interactions.

## Roadmap

**Typed DOM props.** Add element-specific attribute and property definitions accepting `Bindable<T> = T | ReadableSignal<T>` so TypeScript checks signal value types.

**Context.** Introduce typed context providers and `use(context)` to read the closest provider's value during rendering. Complete this before adding contextual error boundary access.

**Error boundary context (after context).** Expose the closest boundary's `{ error, reset }` through `use(ErrorBoundary)`, including inside fallback descendants, and introduce fallback render functions without arguments. Add explicit `reset()` alongside automatic recovery when child inputs change. Errors in a fallback must still reach an enclosing boundary.

**Portals.** Render children into a separate DOM container while preserving their place in the component tree, including context, lifecycle ownership, boundaries, and scheduling within the originating root. Support updates and cleanup when the portal is removed or its target changes. Decide event propagation semantics explicitly, including how portals interact with any future event delegation.

## Test coverage roadmap

**Nested `use` calls.** Cover `use(monitor => use(source))` with signals, custom readers, and promises, plus context once implemented. Verify that nested signal reads share the callback's monitor and track the executing render or effect, while untracked callers remain untracked. Nested promise reads should preserve render-only access, suspension, rejection, and boundary handling; returning a promise from a reader without passing it to `use` should still return the promise unchanged. Verify that nesting preserves ownership and restores the surrounding monitor after errors or suspension, and that future nested context reads resolve the closest provider.

**Render callback tracking.** Add coverage for rendering functions passed through props or children that read model-level signals or signals retained by a parent's `useRef`. Verify that the executing child subscribes, while a parent that only passes the function does not. Include forwarding through intermediate components, sharing a callback between children, and conditional calls or changing signal dependencies. Check that the same callback tracks an effect when called there, and reads untracked in ref initializers, cleanup, event handlers, timers, and after `await`.

## Optimization roadmap

After completing the feature and test coverage roadmaps, establish repeatable performance benchmarks and a baseline. Evaluate each optimization against that baseline for rendering time and allocations, retaining changes with measured benefits.

**Internal property mangling.** Apply the repository's underscore naming convention to all internal properties, fields, and methods so the shared [production build configuration](../../tsdown.config.mjs) can shorten them with Terser. Preserve public API names and externally defined properties, including DOM and promise status fields. Verify consistent mangling across build chunks and compare minified and gzip bundle sizes before and after.

**Shared internal helpers.** Audit signal-dom for common utilities already provided by [`@owanturist/internals`](../internals/src) and reuse those helpers instead of duplicating them locally. Keep shared behavior defined in one place; the build bundles these source-only helpers into each package without a runtime dependency on the internals package.

**Lazy render monitors.** Defer creating and connecting a component's render monitor until its first tracked signal read through `use`. Components without tracked reads should avoid this allocation, including those that only use lifecycle hooks. Preserve callback ownership, dependency cleanup, and suspended-render behavior. Benchmark static components and components with tracked reads.

**Event delegation.** Consider sharing native event listeners within each mounted root. Benchmark listener setup, updates, teardown, memory, and dispatch time against the current direct listeners. Account for propagation, capture, non-bubbling events, `currentTarget`, and independent roots before deciding whether the gains justify the added complexity.

## Open questions

- Improve loop detection so large batches of independent updates do not hit a total-run cap.
- Memoization and interruptible renders.
- Effect re-run ordering and tracking implicit signal conversions such as `String(signal)`.
