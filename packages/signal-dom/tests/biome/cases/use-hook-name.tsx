import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: Verify that the plugin recognizes namespace imports.
import * as dom from "@owanturist/signal-dom"
import {
  createContext,
  useRef as createRef,
  use,
  useEffect,
  useEvent,
  useMemo,
  use as useValue,
} from "@owanturist/signal-dom"

import { useCounter as counter, useCounter } from "./custom-hooks"

const source = Signal(1)
const Count = createContext(0)
const cached = Promise.resolve(1)
const action = () => undefined

// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An ordinary helper registers an effect.
export function registerEffect() {
  useEffect(action, [])
}
// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An ordinary helper registers an event.
export function registerEvent() {
  return useEvent(action)
}
// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: A wrapped initializer registers a memo.
export const registerMemo = (() => useMemo(() => 0, [])) satisfies () => number
// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An ordinary helper calls an aliased built-in hook.
export function registerRef() {
  return createRef(0)
}
// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An ordinary helper calls a custom hook.
export function registerCounter() {
  return useCounter()
}
// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An imported alias still calls a custom hook.
export function registerAlias() {
  return counter()
}

export function factory() {
  // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: Only the inner helper registers a hook.
  function register() {
    // biome-ignore lint/complexity/useLiteralKeys: Exercise a computed hook call.
    // biome-ignore lint/performance/noDynamicNamespaceImportAccess: Exercise a computed namespace hook call.
    return dom["useEvent"](action)
  }
  return register
}

// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: The default parameter registers a built-in hook.
export function defaultRef(value = createRef(0)) {
  return value
}

// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An arrow's default calls an aliased custom hook.
export const defaultCounter = (value = counter()) => value

export const hooks = {
  // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: An object method calls a namespaced hook.
  register() {
    return dom.useEvent(action)
  },
  useRegister() {
    return dom.useEvent(action)
  },
}

export function useOptional(enabled: boolean) {
  if (enabled) {
    useEffect(action, [])
    useEvent(action)
    useMemo(() => 0, [])
    createRef(0)
    useCounter()
  }
}

export const App = ({ enabled }: { enabled: boolean }) => {
  if (enabled) {
    useOptional(enabled)
    counter()
  }
  return null
}

export function count() {
  return use(source)
}
export const context = () => use(Count)
export const readCached = () => use(cached)
export const aliasedRead = () => useValue(source)
export const readWithMonitor = () => use((monitor) => source.read(monitor))
