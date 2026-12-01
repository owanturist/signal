import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("tracks the executing child, replaces sources, and preserves later reads", () => {
  const log: Array<string> = []

  const first = Signal(1)
  const second = Signal(10)
  const selected = Signal({ source: first })
  const tail = Signal(0)

  const Content = () => {
    const value = use(() => use(use(selected).source))
    const suffix = use(tail)
    log.push(`${value}:${suffix}`)
    return (
      <p>
        {value}:{suffix}
      </p>
    )
  }

  const App = () => {
    log.push("parent")
    return <Content />
  }

  const { act } = render(<App />)

  expect(screen.getByText("1:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", "1:0"])

  act(() => {
    first.write(2)
  })

  expect(screen.getByText("2:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", "1:0", "2:0"])

  act(() => {
    selected.write({ source: second })
  })

  expect(screen.getByText("10:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0"])

  act(() => {
    first.write(3)
  })

  expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0"])

  act(() => {
    second.write(11)
  })

  expect(screen.getByText("11:0")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0", "11:0"])

  act(() => {
    tail.write(1)
  })

  expect(screen.getByText("11:1")).toBeInTheDocument()
  expect(log).toStrictEqual(["parent", "1:0", "2:0", "10:0", "11:0", "11:1"])
})

it("tracks only the effect and replaces nested subscriptions", () => {
  const log: Array<string> = []

  const first = Signal(1)
  const second = Signal(10)
  const selected = Signal({ source: first })
  const tail = Signal(0)

  const Content = () => {
    log.push("render")
    useEffect(() => {
      const value = use(() => use(use(selected).source))
      log.push(`${value}:${use(tail)}`)
    }, [])
    return null
  }

  const { act } = render(<Content />)

  expect(log).toStrictEqual(["render", "1:0"])

  act(() => {
    first.write(2)
  })

  expect(log).toStrictEqual(["render", "1:0", "2:0"])

  act(() => {
    selected.write({ source: second })
  })

  expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0"])

  act(() => {
    first.write(3)
  })

  expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0"])

  act(() => {
    second.write(11)
  })

  expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0", "11:0"])

  act(() => {
    tail.write(1)
  })

  expect(log).toStrictEqual(["render", "1:0", "2:0", "10:0", "11:0", "11:1"])
})
