import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../helpers"

it("scopes helper hooks without keying their returned nodes", async () => {
  const log: Array<number | string | undefined> = []

  const user = userEvent.setup()
  const Row = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{use(count)}
      </button>
    )
  }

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

  expect(text(root)).toBe("a:0b:0")
  expect(log).toStrictEqual([undefined, undefined])

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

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
