import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: Verify that the plugin recognizes namespace imports.
import * as dom from "@owanturist/signal-dom"
import {
  createContext,
  useRef as createRef,
  lazy,
  memo,
  use,
  useMemo as useDomMemo,
  useEffect,
  useEvent,
} from "@owanturist/signal-dom"

import {
  useCounter as counter,
  useEvent as customEvent,
  useMemo as customMemo,
  useCounter,
} from "./custom-hooks"

const source = Signal(1)
const Count = createContext(0)
const noop = () => undefined
const Widget = ({ render }: { render: () => number }) => <p>{render()}</p>

function useNamedListener() {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: This named listener executes as an effect.
  useCounter()
}

function useNamedListenerWithCleanup() {
  return () => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: The named effect returns this inline cleanup.
    createRef(0)
  }
}

function useCleanup() {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: A named effect returns this named cleanup.
  useCounter()
}

function namedListenerReturningCleanup() {
  return useCleanup
}

function useMemo() {
  useCounter()
}

const hooks = { useEvent: customEvent }

export const App = () => {
  useEffect(useNamedListener, [])
  useEffect(useNamedListenerWithCleanup, [])
  useEffect(namedListenerReturningCleanup, [])
  useEffect(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in an effect listener.
    createRef(0)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in an effect listener.
    useCounter()
    use(source)
    return () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in effect cleanup.
      dom.useEvent(noop)
      // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: An aliased custom hook in effect cleanup.
      counter()
      use(Count)
    }
  }, [])

  const run = useEvent(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: An assertion invokes a built-in hook in an event.
    expect(() => useEffect(noop, [])).toThrow()
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: An assertion directly invokes a custom hook in an event.
    expect(useCounter).toThrowError()
    use(source)
    // biome-ignore lint/correctness/noNestedComponentDefinitions: A nested component establishes its own hook owner.
    const Child = () => useCounter()
    return <Child />
  })

  useDomMemo(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a memo factory.
    useDomMemo(() => 0, [])
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a memo factory.
    useCounter()
    return use(source)
  }, [])

  createRef(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a ref initializer.
    createRef(0)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a ref initializer.
    counter()
    return use(source)
  })

  use((monitor) => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a use reader.
    useEvent(noop)
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a use reader.
    useCounter()
    return source.read(monitor) + use(Count)
  })

  return (
    <button
      type="button"
      ref={() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a native ref callback.
        useEffect(noop, [])
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a native ref callback.
        useCounter()
        use(Count)
      }}
      onClick={() => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a native JSX handler.
        createRef(0)
        // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a native JSX handler.
        useCounter()
        run()
      }}
    >
      <Widget render={() => useCounter()} />
    </button>
  )
}

export const Comparison = memo(App, () => {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a memo comparator.
  createRef(0)
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a memo comparator.
  useCounter()
  return true
})

export const Loader = lazy(() => {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Built-in registration in a lazy loader.
  createRef(0)
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Custom registration in a lazy loader.
  counter()
  return Promise.resolve({ default: App })
})

export const CustomBuiltInNames = () => {
  useEffect(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: The local useMemo is a custom hook.
    useMemo()
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: The imported useMemo alias also registers a custom hook.
    customMemo()
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: The imported useEvent alias also registers a custom hook.
    customEvent()
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-hook-in-callback: Calling the custom useEvent method registers a hook.
    hooks.useEvent()
  }, [])
  return null
}
