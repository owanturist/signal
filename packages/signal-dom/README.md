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

`useRef`, `useMemo`, `useEvent`, and `useEffect` require the compiler and receive their identities from it. Development ids include the project-relative file and source location; production ids use a short module hash and call-site number. Compiler errors retain source locations in both modes. Vite selects the format automatically and accepts `include` and `exclude` filters; other tools can use `transformHooks` from `@owanturist/signal-dom/compiler` with `production: true` for compact ids. Optional custom hook calls and custom hook calls through `super` currently produce compiler errors.

For Biome 2.6.9 or later, enable the `@owanturist/signal-dom` lint preset in an override. Adjust `includes` to match your Signal DOM files.

```json
{
  "overrides": [
    {
      "includes": ["src/**/*.{ts,tsx}"],
      "plugins": ["@owanturist/signal-dom/presets/recommended"],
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
                  { "name": "useMemo", "closureIndex": 0, "dependenciesIndex": 1 },
                  { "name": "useRef", "stableResult": true },
                  { "name": "useEvent", "stableResult": true }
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

### Biome lint rules

The preset enables the following rules. To enable one individually, use `@owanturist/signal-dom/<rule-name>` in `plugins`.

| Rule | Severity | What it checks |
| --- | --- | --- |
| `use-hook-name` | Error | Helpers that register hooks use a `use*` name. For example, rename `register` to `useRegister` when it calls `useEvent`. Conditional registration is allowed. |
| `no-hook-in-callback` | Error | Move built-in and custom hook registration out of effect listeners and cleanups, `useEvent` callbacks, `use` readers, ref initializers, memo factories and comparators, lazy loaders, and native JSX event and ref callbacks. Plain `use(signal)` reads are allowed where those callbacks provide a monitor. |
| `no-event-call-during-render` | Error | Call a `useEvent` result from an effect or event handler. A component can pass the result directly to `onClick`. The check follows local event bindings in renders, memo comparators, and native JSX property readers. |
| `no-use-in-deferred-callback` | Error | Flags Signal DOM's `use()` in timer, microtask, animation frame, and promise callbacks, and after a preceding `await` in the same callback. This code runs without the monitor `use()` requires. Read before deferring, call a committed `useEvent` function for signal or context reads, or use `untracked(signal)` inside the deferred callback. |
| `use-keyed-in-iteration` | Error | Give built-in and custom hook registrations and JSX list items a stable per-item `keyed()` scope. A literal key inside a loop repeats across iterations. Covers loop statements and inline iterator callbacks such as `.map()` and `.forEach()`. JSX returned from `.map()` or `.flatMap()`, or appended with `.push()` or `.unshift()` in a loop, is checked. `key` is an ordinary JSX prop. |
| `no-fresh-promise-in-use` | Warning | Pass a reusable promise to `use()` so a suspended render can retry with it. The rule checks direct `fetch()`, `new Promise()`, and known `Promise` factory calls. |

The checks use local syntax and bindings. Runtime guards cover cases such as invoking an event through synchronous DOM dispatch or reaching a read after an `await` on a separate control-flow path. With Biome 2.5 and a `node_modules` installation, a syntax-based version of the hook naming rule is available at `./node_modules/@owanturist/signal-dom/use-hook-name.grit`. The packaged preset also resolves aliases and shadowed names through lexical bindings.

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

Use `unsafeHTML` on a native element to render trusted or sanitized markup. SignalDOM assigns the string directly to the element's `innerHTML` without sanitizing it.

```tsx
<section unsafeHTML={trustedMarkup}>
  <Preview />
</section>
```

A string takes precedence over JSX children and disposes any previously mounted children, including their effects, refs, and listeners. The setter runs only when the string changes, and `""` leaves the element's own content empty. Pass `null`, `undefined`, or omit `unsafeHTML` to restore JSX children. SignalDOM reattaches any external portal nodes after an `innerHTML` assignment, preserving their identity. Snapshots retain the string in `props.unsafeHTML` with an empty `children` array.

`mount(node, container)` unmounts the previous root and replaces ordinary content in the container. Portals from other roots stay in place. Elements, shadow roots, and document fragments are supported. Omitting the container renders snapshots without accessing the DOM. `root.unmount()` removes its rendered nodes, listeners, and refs.

For tests, `await act(root, () => count.write(1))` runs an action and settles that root's pending renders, bindings, and effects. Use `await act(root)` to flush pending work without a callback. For asynchronous actions, `act` waits for the promise returned by the callback. Call it from test code outside the component render and lifecycle cycle, including outside component event handlers, timers, and promise continuations. Awaited `user-event` interactions do not need an extra `act` wrapper.

Use `await act(root, () => rerender(root, <App label="updated" />))` to update a mounted root while preserving matching DOM and component state. Import `snapshot(root)` to copy the current output. These utilities are tree-shaken when unused. Production updates flush automatically in a microtask.

HTML props use camelCase spellings such as `className` (written to the `class` attribute), `autoComplete`, and `srcDoc`. Their original DOM spellings are excluded from the types. Both `for`/`htmlFor` remain available, and `data-*`/`aria-*` keep their hyphens. `onClick`, `onInput`, and other `on*` handlers receive native events; a `Capture` suffix enables capture. Updating a handler keeps its DOM listener attached and replaces only the callback. Controlled `value`, `checked`, and `selected` are restored on each render.

`style` accepts CSS text or an object. Numeric lengths use `px`; unitless properties and CSS custom properties retain raw numbers. SVG elements and HTML inside `foreignObject` use their respective namespaces.

An element's `ref` accepts a callback or a writable signal. Callbacks receive the DOM element as their first argument before effects run, and `null` when detached or replaced. Passing a signal is shorthand for a callback that writes the received value into it. Reusing the same ref skips reassignment on re-render; changing it clears the old ref before assigning the new one. Signal reads through `use` in ref callbacks are untracked. JSX infers the element type for built-in tags. Custom components receive `ref` as an ordinary prop.

### TypeScript

`Node` is any renderable value accepted as element children, component output, or root content, including signals and nested arrays. `Element` is the description produced by JSX or `createElement`: either a `NativeElement` for a native tag or a `ComponentElement` for a component invocation. These descriptions are separate from browser DOM elements.

`Component<Props>` describes a function returning `Node`; children must be declared explicitly. `ElementProps<typeof Button>` extracts a component's props, and `ElementProps<"button">` extracts native button props.

`RefCallback<HTMLInputElement>` describes a callback receiving a native input element or `null`. `Ref<HTMLInputElement>` accepts either that callback or a writable signal. Ref type arguments describe browser DOM elements, not the library's `Element` descriptions.

```tsx
import type { Component, CSSProperties, Node } from "@owanturist/signal-dom"

const style: CSSProperties = {
  padding: 12,
  backgroundColor: "var(--accent)",
  "--accent": "lavender",
}

const Card: Component<{ title: string; children?: Node }> = ({ title, children }) => (
  <section style={style}>
    <h2>{title}</h2>
    {children}
  </section>
)
```

Native props check the element's attributes and signal value types through `Bindable<T> = T | ReadableSignal<T>`. Event handlers infer native events, element-specific `currentTarget`, and `this`; `target` remains `EventTarget | null`. Optional DOM props accept `undefined`, not `null`; ref callbacks still receive `null` on detach.

`CSSProperties` uses the same `csstype` definitions as React, with `--${string}` custom properties accepting strings or numbers. Bind a signal to the whole style object; individual declarations take plain CSS values. SVG attributes use native spellings, such as `viewBox` and `stroke-width`.

Declare custom elements by augmenting `IntrinsicElements`; JSX, `h`, and `ElementProps` share the registration:

```ts
import type { Bindable, NativeElementAttributes } from "@owanturist/signal-dom"

declare module "@owanturist/signal-dom" {
  interface IntrinsicElements {
    "count-display": NativeElementAttributes<HTMLElement> & {
      readonly count: Bindable<number>
    }
  }
}
```

TypeScript gives JSX expressions a shared element type, so a slot cannot enforce the original tag or props of `<Content />`. Use component slots or render callbacks to check their accepted props instead. TypeScript also skips unknown hyphenated JSX attributes, including arbitrary `data-*` values; typed props objects and `h` check those values.

### Context

Define contexts once, outside rendering. With no fallback, a context requires a provider; an explicit fallback makes it optional, including `undefined`:

```tsx
import { Signal } from "@owanturist/signal"
import { createContext, use } from "@owanturist/signal-dom"

const Count = createContext<Signal<number>>()
const Theme = createContext("light")
const count = Signal(0)

const Counter = () => {
  const count = use(Count)

  return (
    <button type="button" onClick={() => count.write((value) => value + 1)}>
      {use(Theme)}: {count}
    </button>
  )
}

const App = () => (
  <Count value={count}>
    <Theme value="dark">
      <Counter />
    </Theme>
  </Count>
)
```

`use(Context)` returns the nearest provider's value. An absent required provider throws to the nearest error boundary; an optional context returns its fallback. `createContext<string>(undefined)` creates an optional `string | undefined` context. Provider values remain required props, and supplying `undefined` is distinct from omitting a provider.

Values are passed unchanged. Here `use(Count)` returns the signal itself; rendering it as a child subscribes to its value. Functions and promises are also returned unchanged. Changes to a provider's value use `Object.is` and notify consumers through an internal signal: render reads subscribe the component, effect reads subscribe the effect, and initializer, cleanup, DOM ref, JSX handler, and `useEvent` callback reads are untracked. A `useEvent` callback reads the registering component’s providers. Timers and promise continuations can enter that context by invoking a `useEvent` function.

**A context read uses the provider scope where the code runs.** JSX evaluates `{use(Theme)}` and `{use(() => use(Theme))}` immediately while building the element. Inside the JSX returned by `App`, those calls see the providers above `App`. The `<Theme>` that `App` returns becomes available when the renderer processes its descendants. At module scope, both calls throw because there is no active render or callback.

Render a child component to read the new value during render. A DOM ref callback runs during commit, and a JSX event handler runs when the event is dispatched. Both can read the button's provider even when the button is a direct child.

```tsx
const ThemeLabel = () => <span>{use(() => use(Theme))}</span>

const App = () => (
  <Theme value="dark">
    {/* {use(() => use(Theme))} would read App's outer theme or "light". */}
    <ThemeLabel />
    <button
      type="button"
      ref={(button) => {
        if (button !== null) {
          button.dataset.theme = use(Theme) // "dark" on attach
        }
      }}
      onClick={() => {
        console.log(use(Theme)) // "dark" on click
      }}
    >
      Log theme
    </button>
  </Theme>
)
```

An object or component can alias a context through `.Provider`. `use(Panel)` and `use(PanelMode)` read the same nearest provider. Keep `PanelMode` module-local when callers only need the `Panel` API.

```tsx
const PanelMode = createContext("summary")

const Panel = ({ children }: { children?: Node }) => (
  <PanelMode value="details">{children}</PanelMode>
)
Panel.Provider = PanelMode

const ModeLabel = () => <span>{use(Panel)}</span>
```

Components and contexts have an optional, writable `displayName`. The compiler gives `const Theme = createContext()` the display name `"Theme"` in development and production. This works for direct calls to named or namespace imports from `@owanturist/signal-dom`. Assign `Theme.displayName` to override it.

A missing required provider produces an error such as `Required context "Theme" has no matching provider.` A context alias uses the wrapper component's `displayName`, then its JavaScript function name, then the context's name. Unnamed required contexts use a generic message.

### Portals

`<Portal target={container}>` renders its children into an element, shadow root, or document fragment. Children still read context from the providers surrounding `<Portal>` in JSX. Their effects, boundaries, and updates belong to the same root.

```tsx
const Toolbar = () => (
  <Theme value="dark">
    <Portal target={document.body}>
      <Menu />
    </Portal>
  </Theme>
)
```

`Menu` can read `"dark"` with `use(Theme)`. Its native events follow the browser’s DOM path. If one JSX button contains another through a portal to `document.body`, clicking the inner button reaches a bubbling listener on the body and skips the outer button. The same rule applies to `submit` from a portaled form.

Use `target={use(elementRef)}` when a JSX ref supplies the target. A `null` target leaves the children unmounted. Once the ref points to a container, the portal appends its children alongside the container’s existing content. Updating children at the same target preserves their identity. Switching containers starts a fresh subtree. Mounting a new root directly into the target clears its existing DOM, including portal content. The portal’s source root still owns its lifecycle. Rerendering the portal into that same cleared target throws. An enclosing error boundary in the source tree can display the error.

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
- **Refs retain values directly.** `useRef(initial)` returns the initial value, without an object wrapper. A function is a lazy initializer called once per lifetime with no arguments. Both `use(signal)` and `untracked(signal)` read without subscribing during initialization. To retain a function, return it from an initializer; its reads follow where it is later called. Use signals for values that should trigger rendering.
- **Keys cover hooks and children.** `keyed(id, fn)` scopes hooks inside `fn` and keys the node it returns; the outermost key wins. Use item keys in loops. Unkeyed children are matched by their index among siblings of the same type. For repeated children of one type, retained values stay at their positions when items reorder.
- **Each mount is independent.** Its renders and effect re-runs batch into a microtask. Unmounting cancels its pending work. Shared signals can schedule multiple roots without coupling their queues.
- **Prepare before committing.** Component functions run synchronously. The renderer prepares their output before changing DOM or committed hooks; suspended attempts are discarded. Replacement ref initializers run during preparation, before the previous component's cleanup.

### Memoized components

> [!NOTE]
> Components with zero props automatically reuse their output on parent-only renders when their type, key, and provider scope stay the same and neither render supplies props or children. Signal updates, context changes, and promise retries can still render the component. Context read only by an effect can update the effect independently.
>
> ```tsx
> const Status = () => <p>Ready</p>
> // Both <Status /> and <MemoizedStatus /> skip the same parent-only renders.
> const MemoizedStatus = memo(Status)
> ```

`memo(Component, arePropsEqual?)` lets a component reuse its last committed output on a parent render. Define the wrapper outside rendering. By default, each prop, including `children`, is compared with `Object.is`.

By default, the wrapper uses its compiler-generated variable name as `displayName`, such as `Panel` in `const Panel = memo(...)`. Without a generated name it uses `Memo`. Assign `displayName` on the wrapper to override it.

If the original component has a `.Provider` association, `use(Wrapped)` reads the same context as `use(Original)`.

```tsx
const Greeting = memo(({ name }: { name: string }) => <p>Hello, {name}!</p>)
```

A custom comparator receives `(previousProps, nextProps)` and returns `true` to reuse the output or `false` to render with the incoming props. Compare every prop that affects the output, including callbacks. The comparator runs synchronously and must be pure. For nested wrappers, comparison proceeds from the outer wrapper inward and stops at the first `true`. Hooks and `use` calls throw there. Signal and context updates and promise retries can still render the component.

### Memoized values and functions

`useMemo(factory, dependencies)` computes a value during render and caches it until an explicit dependency changes or a signal or context read through `use` in the factory changes. When a new result commits, its subscriptions replace the previous ones. A committed render that skips the hook discards the cache and disconnects its subscriptions. List captured render values in the dependency array.

To memoize a function, return it from the factory. Work done before returning the function runs when a tracked read or explicit dependency invalidates the memo.

```tsx
const selectedFilter = Signal("")

const Filter = ({ label }: { label: string }) => {
  const onClick = useMemo(() => {
    const normalized = label.trim().toLowerCase()
    return () => selectedFilter.write(normalized)
  }, [label])

  return <button type="button" onClick={onClick}>{label}</button>
}
```

### Stable event callbacks

`useEvent(callback)` returns a function with a stable identity that calls the latest committed callback. Pass it through props, attach it to JSX events, or schedule it with a timer. A suspended or failed render leaves the last committed callback in place. If a commit skips the call or unmounts the component, a saved function keeps its last committed callback and providers. A later registration starts a fresh lifetime.

```tsx
const SaveButton = memo(({ onSave }: { onSave: () => void }) => (
  <button type="button" onClick={onSave}>Save</button>
))

const Editor = ({ documentId, save }: { documentId: string; save: (id: string) => void }) => {
  const onSave = useEvent(() => save(documentId))
  return <SaveButton onSave={onSave} />
}
```

`SaveButton` can skip re-rendering when `documentId` changes. Its click handler uses the new ID after the commit.

Call the returned function outside render. It forwards the receiver, arguments, and return value. During the synchronous call, `use(signal)` and `use(reader)` read untracked and `use(Context)` resolves the registering component’s providers. Use `await` and `try/catch` for promises. After `await`, call a `useEvent` function to read context or use `untracked` to read signals.

### Signals and effects

`use(signal)` returns the signal's value and tracks the rendering component, the `useMemo` factory, or the `useEffect` listener. Signal and reader calls are untracked inside the `useRef` initializer, the cleanup function returned by a `useEffect` listener, `useEvent` callbacks, and callbacks passed to DOM props such as `ref` and `onClick`. Synchronous helpers, `keyed` callbacks, and nested reader callbacks share their caller's monitor. Register hooks outside `use(reader)` callbacks and any synchronous helpers they call. Calls in timers, promise continuations, manually registered event listeners, and ordinary outside code throw rather than silently reading untracked. Reading a signal that holds a promise returns that promise; use it separately during render to suspend.

`use((monitor) => result)` supplies the active monitor for custom readers or multiple reads. For reads outside signal-dom's synchronous callbacks, use `untracked(signal)` or `untracked((monitor) => result)` from `@owanturist/signal`. It can also bypass tracking during render or an effect.

JSX event handlers and `useEvent` callbacks supply an untracked monitor for their synchronous execution. After `await`, use `untracked` for signal reads. Handlers registered directly with `addEventListener` do not receive a monitor from signal-dom. Promise reads and hook registration still require rendering.

Custom signals' `read(monitor)` methods use their supplied monitor to read dependencies. They cannot call `use` or register hooks, even when consumed during a component render or effect. This keeps custom data abstractions independent of signal-dom.

Converting a signal with `String(signal)` or serializing it with `JSON.stringify(signal)` does not subscribe. Read the value with `use(signal)` before conversion during render or an effect when the result should be reactive.

`useEffect(listener, dependencies?)` first runs synchronously after the complete rendered tree has updated the DOM and assigned refs, children before parents. Explicit dependencies are compared by length and `Object.is`; their number can change. `[]` skips render-driven re-runs, while omitted dependencies or `undefined` request a run after every render.

Listeners receive no arguments. Signals read with `use(signal)` can also trigger re-runs, independently of the dependency array:

```tsx
const count = useRef(() => Signal(0))

useEffect(() => {
  console.log(label, use(count))
}, [label])
```

Here `label` comes from the render's closure, while `count` is a signal retained by `useRef`. Each run replaces its signal subscriptions and uses the latest render's closure. Tracking belongs to the synchronous listener; `use` reads in cleanup are untracked. Use `untracked` for reads in timers, promise callbacks, or code after `await`. Pending renders settle before effect re-runs, and cleanup runs before a re-run, when the hook becomes inactive, or on unmount.

### Promises and boundaries

`use(promise)` reads a promise during synchronous rendering. It returns fulfilled values, suspends on pending promises, and throws rejection reasons. It can appear in branches and loops and does not require the compiler. The caller owns promise creation, caching, invalidation, and retries; provide the same promise across render attempts. A cached `import()` promise works the same way and returns the module containing the component.

`useMemo` factories and `useRef` initializers can call `use(promise)`. A pending promise suspends the component and retries the render when it settles. To use the resolved value in a `useEffect` listener, read the promise during render and pass the value through the dependency array.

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

`lazy(loader, exportName?)` defines a component loaded on its first render. Define it once, outside rendering; all its instances share the cached promise, including across roots and remounts. It selects the module's `default` export unless an export name is supplied. Component exports receive props and children, with types inferred from the selected export. Static JSX exports such as `export default <div>hello</div>` take no props. Each mount gives the exported JSX its own DOM and component lifecycle.

By default, the wrapper uses its compiler-generated variable name as `displayName`. Without a generated name it uses `Lazy` for the default export or `lazy(ExportName)` for a named export. The name stays stable as the export loads. Assign `displayName` on the wrapper to override it.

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

`SuspenseBoundary` (also exported as `Suspense`) displays its fallback until its content is ready. Siblings reveal together; nested boundaries reveal independently. Retries render from the beginning. An initial suspended attempt retains no hook values and runs no effects. Previously committed content is detached while the fallback is visible, retaining its DOM nodes, refs, and running effects with their committed callbacks. Conditional hook cleanup happens only when a successful retry commits, or on unmount. Changed content inputs, tracked dependencies, and promise settlement retry suspended content. Fallback-only updates leave suspended content waiting for its existing dependencies.

`ErrorBoundary` handles descendant render, DOM commit, and effect errors, including ref assignments and signal-bound property updates. Its `fallback` accepts a node or a render callback that receives `{ error, reset }`. The callback runs as a component and can use hooks and reactive reads.

```tsx
import { ErrorBoundary } from "@owanturist/signal-dom"

const App = () => (
  <ErrorBoundary
    fallback={({ error, reset }) => (
      <div role="alert">
        <p>{String(error)}</p>
        <button type="button" onClick={reset}>Retry</button>
      </div>
    )}
  >
    <SettingsPanel />
  </ErrorBoundary>
)
```

`error` is the value that was thrown. `reset()` schedules another attempt to render the failed content.

Changed child inputs and changes to signals read during a failed render or property binding also retry the content. Success replaces the fallback, pending work reaches `SuspenseBoundary`, and another failure updates the error. Updates used only by the fallback stay local to it. Fallback errors and suspensions reach enclosing boundaries, including when a DOM commit failure triggered the fallback. An enclosing `SuspenseBoundary` retains previously committed content while recovery is pending. Event handlers and unrelated asynchronous work remain the caller's responsibility.

Do not swallow `use()` suspension in `try/catch`; recover with a promise's `.catch()` before passing it to `use()`, or use an error boundary.

The [tests](./tests) cover these contracts. DOM tests use Testing Library queries and `user-event` for interactions.

## Roadmap

**Research: static context requirements.** Explore compiler analysis of context requirements across components, custom hooks, and callbacks, with diagnostics for missing required providers. Combine consumption across reachable branches and intersect provider guarantees across paths where a child slot renders. Resolve requirements within their actual provider scope: returned providers cannot satisfy the component's own reads or sibling consumers. Preserve callback execution ownership and transitive requirements across modules. Assess TypeScript or lint integration, distinguishing verified coverage, missing providers, and unknown dynamic composition.

**`use()` reads after branching suspension.** Extend the deferred-callback rule beyond preceding `await` statements and initializers to follow suspension across branches.

**Consolidate Biome linting.** Once the workspace and Signal DOM use the same Biome version, enable the Signal DOM preset in the workspace config. Remove `lint:signal-dom`, `lint:rules`, and `--skip=plugin` so the standard lint and check commands run the Signal DOM rules directly.

## Test coverage roadmap

**HTML attributes and properties with special behavior.** Extend the contracts and focused tests for:

- `textarea.value`, including its relationship to children, default text, and user edits.
- Radio `checked` values and grouping by `name` and form ownership.
- Number, range, and date input values, including native normalization and updates alongside constraints.
- File inputs: clearing their value and handling rejected nonempty assignments.
- `defaultValue`, `defaultChecked`, and `defaultSelected`, including native form reset with signal bindings.
- `progress.value` and `max`, including removing the value to restore the indeterminate state.
- Enumerated attributes such as `contenteditable`, `draggable`, and `spellcheck`, distinguishing `false` from omission.
- `tabindex`: initial values, updates, removal, and signal bindings, including `0` and `-1`.
- `autofocus`: boolean attribute updates and signal bindings; verify actual automatic focus in browser tests.

Group coverage by distinct behavior rather than repeating it for every element. Cover plain values and signal bindings where their handling differs, including relevant user interactions.

**Nested reader suspension restoration.** Extend the existing nested `use` coverage with explicit monitor and owner restoration checks after a nested promise read suspends during render, including fallback and subsequent render work. Reuse the existing render/effect signal-reader monitor, caught-error, promise-settlement, and unchanged promise-return tests. Nested context reads belong with the context feature.

**Hook registration inside hook callbacks.** Cover direct registration for every outer/inner hook pair, distinguishing initializers, memo factories, listeners, and cleanup. Reuse existing cases. Add each future hook on both axes and introduce columns for its distinct callback stages.

**Conditional render callback tracking.** Cover callbacks passed through props or children that are skipped and reactivated, switch signal dependencies, or are supplied as children. Reuse the existing model-level/parent-ref source, shared-callback, and forwarding tests. Verify that the same `use`-reading callback tracks an effect when called by its listener, reads untracked during initialization, cleanup, or DOM ref callbacks, and rejects ordinary outside calls.

## Optimization roadmap

After completing the feature and test coverage roadmaps, establish repeatable performance benchmarks and a baseline. Evaluate each optimization against that baseline for rendering time and allocations, retaining changes with measured benefits.

**Internal property mangling.** Apply the repository's underscore naming convention to all internal properties, fields, and methods so the shared [production build configuration](../../tsdown.config.mjs) can shorten them with Terser. Preserve public API names and externally defined properties, including DOM and promise status fields. Verify consistent mangling across build chunks and compare minified and gzip bundle sizes before and after.

**Shared internal helpers.** Audit signal-dom for common utilities already provided by [`@owanturist/internals`](../internals/src) and reuse those helpers instead of duplicating them locally. Keep shared behavior defined in one place; the build bundles these source-only helpers into each package without a runtime dependency on the internals package.

**Lazy render monitors.** Defer creating and connecting a component's render monitor until its first tracked signal read through `use`. Components without tracked reads should avoid this allocation, including those that only use lifecycle hooks. Preserve callback ownership, dependency cleanup, and suspended-render behavior. Benchmark static components and components with tracked reads.

**Event delegation.** Consider sharing native event listeners within each mounted root. Benchmark listener setup, updates, teardown, memory, and dispatch time against the current direct listeners. Preserve the native event path through portal destinations, capture, non-bubbling events, `currentTarget`, and independent roots.

## Open questions

- Improve loop detection so large batches of independent updates do not hit a total-run cap.
- Interruptible renders.
- Effect re-run ordering.
