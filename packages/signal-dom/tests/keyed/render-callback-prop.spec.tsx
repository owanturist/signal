import { Signal } from "@owanturist/signal"
import { keyed, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

it("scopes independent retained values in the executing child", () => {
  const log: Array<string> = []

  const source = Signal(0)

  const Content = ({ read }: { read: (key: string, value: number) => number }) => {
    const value = use(source)
    log.push("child")

    return (
      <p>
        {read("first", value)}:{read("second", value + 10)}:{value}
      </p>
    )
  }

  const Parent = () => <Content read={(key, value) => keyed(key, () => useRef(value))} />

  const { act } = render(<Parent />)

  expect(screen.getByText("0:10:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["child"])

  act(() => {
    source.write(1)
  })

  expect(screen.getByText("0:10:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["child", "child"])
})
