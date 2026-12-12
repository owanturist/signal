import { useRef as createRef, use as useValue } from "@owanturist/signal-dom"

import { useCounter as counter } from "./custom-hooks"

export function read(createRef: () => number, counter: () => number) {
  return createRef() + counter()
}

export function readContext(context: Parameters<typeof useValue>[0]) {
  return useValue(context)
}

export function factory() {
  function useValue() {
    return counter()
  }
  // biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: The local hook shadows the library's use alias.
  function register() {
    return useValue()
  }
  return register
}

// biome-ignore lint/plugin/@owanturist/signal-dom/use-hook-name: The ordinary helper calls the aliased library hook.
export const registerRef = () => createRef(0)
