import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { render, text } from "../../helpers"

it("scopes helper hooks without keying their returned nodes", () => {
  const log: Array<number | string | undefined> = []

  const Row = ({ label }: { label: string }) => <button type="button">{label}</button>

  function useRow(label: string) {
    useRef(label)

    return <Row label={label} />
  }

  const App = () => {
    const rows = [useRow("a"), useRow("b")]

    log.push(...rows.map((row) => row.key))

    return <div>{rows}</div>
  }

  const { root, unmount } = render(<App />)

  expect(text(root)).toBe("ab")
  expect(log).toStrictEqual([undefined, undefined])

  unmount()
})

it("keeps nested built-in and helper arguments independent", () => {
  const input = Signal(1)

  function useValue(value: number) {
    return useRef(value)
  }

  const App = () => {
    const first = useRef(useValue(use(input)))
    const second = useValue(useValue(use(input)))

    return (
      <div>
        {first}:{second}:{use(input)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("1:1:1")

  act(root, () => {
    input.write(2)
  })

  expect(text(root)).toBe("1:1:2")

  root.unmount()
})

it("preserves method receivers and evaluates the callee before arguments exactly once", () => {
  const log: Array<string> = []

  const input = Signal(1)
  const helpers = {
    initial: 3,
    get useValue() {
      log.push("method")

      return function useValue(this: { initial: number }, value: number) {
        log.push("hook")

        return useRef(this.initial + value)
      }
    },
  }

  function receiver() {
    log.push("receiver")

    return helpers
  }

  function argument() {
    log.push("argument")

    return use(input)
  }

  const App = () => <div>{receiver().useValue(argument())}</div>

  const root = mount(<App />)

  expect(text(root)).toBe("4")
  expect(log).toStrictEqual(["receiver", "method", "argument", "hook"])

  act(root, () => {
    input.write(2)
  })

  expect(text(root)).toBe("4")
  expect(log).toStrictEqual([
    "receiver",
    "method",
    "argument",
    "hook",
    "receiver",
    "method",
    "argument",
    "hook",
  ])

  root.unmount()
})
