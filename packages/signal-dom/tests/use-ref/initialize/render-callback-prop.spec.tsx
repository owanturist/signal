import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("retains values in the executing child and resets them after removal", () => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const visible = Signal(true)

  const Content = ({ read }: { read: (value: number) => number }) => {
    const value = use(source)
    log.push(value)
    return <p>{read(value)}</p>
  }

  const App = () => {
    log.push("parent")
    const read = (value: number) => useRef(() => value)
    return use(visible) && <Content read={read} />
  }

  const { act } = render(<App />)

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", 1])

  act(() => {
    source.write(2)
  })

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", 1, 2])

  act(() => {
    visible.write(false)
  })

  expect(screen.queryByText("1")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["parent", 1, 2, "parent"])

  act(() => {
    visible.write(true)
  })

  expect(screen.getByText("2")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", 1, 2, "parent", "parent", 2])
})
