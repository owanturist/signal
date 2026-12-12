import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: Verify that the plugin recognizes namespace imports.
import * as dom from "@owanturist/signal-dom"
import { createContext, use as read, useEvent, useRef } from "@owanturist/signal-dom"

import { useCounter } from "./custom-hooks"

const source = Signal(1)
const Count = createContext(0)
const ready = Promise.resolve(1)

export const App = () => {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Fetch creates a fresh promise each time.
  read(fetch("/data"))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: A constructed promise is fresh.
  dom.use(new Promise<number>((resolve) => resolve(1)))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Promise.all creates a new promise.
  dom.use(Promise.all([ready]))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Resolving a primitive creates a new promise.
  dom.use(Promise.resolve("value"))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Resolving undefined creates a new promise.
  read(Promise.resolve(undefined))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Resolving a signed number creates a new promise.
  read(Promise.resolve(-1))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Resolving an untagged template creates a new promise.
  read(Promise.resolve(`value ${read(source)}`))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Resolving an object literal creates a new promise.
  read(Promise.resolve({ source }))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: Resolving an array literal creates a new promise.
  read(Promise.resolve([ready]))
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-fresh-promise-in-use: A chain created from a fresh fetch is also fresh.
  dom.use(globalThis.fetch("/data").then((response) => response.text()))
  read(ready)
  read(Promise.resolve(ready))
  read(source)
  read(Count)
  read(() => fetch("/data"))
  useRef(ready)
  useEvent(() => fetch("/data"))
  useCounter()
  return null
}

export const Foreign = (fetch: () => Promise<number>) => {
  read(fetch())
  return null
}
