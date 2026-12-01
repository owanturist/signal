// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { transformHooks } from "../../../compiler/transform"
import { text } from "../../helpers"

const options = { filename: "/project/src/app.ts", root: "/project" }

it.each(["useValue?.()", "class Child extends Parent { run() { return super.useValue() } }"])(
  "retains source locations in production compiler errors: %s",
  (source) => {
    expect(() => transformHooks(source, { ...options, production: true })).toThrow("src/app.ts:1:")
  },
)

it("restores helper scopes after a caught error", () => {
  const log: Array<string> = []

  const active = Signal(true)

  function useBroken() {
    throw new Error("helper failed")
  }

  const App = () => {
    if (use(active)) {
      try {
        useBroken()
      } catch {
        log.push("caught")
      }
    }

    const value = useRef(() => {
      log.push("init")

      return 1
    })

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["caught", "init"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("1")
  expect(log).toStrictEqual(["caught", "init"])

  root.unmount()
})

it.each(["useValue?.()", "helpers?.useValue()", "helpers?.get().useValue()"])(
  "rejects unsupported optional calls: %s",
  (source) => {
    expect(() => transformHooks(source, options)).toThrow(
      "Optional calls to hook helpers are not supported",
    )
  },
)

it("rejects calls through super", () => {
  const source = "class Child extends Parent { run() { return super.useValue() } }"

  expect(() => transformHooks(source, options)).toThrow(
    "Calls to hook helpers through super are not supported",
  )
})
