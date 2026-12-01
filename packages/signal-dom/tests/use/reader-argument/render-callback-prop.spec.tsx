import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it.each([
  { storage: "model", retain: (source: Signal<number>) => source },
  { storage: "parent ref", retain: (source: Signal<number>) => useRef(() => Signal(use(source))) },
])(
  "subscribes receiving children through shared and forwarded callbacks: $storage",
  ({ retain }) => {
    const log: Array<unknown> = []

    const initial = 1
    const changed = 2
    const model = Signal(initial)
    let retained = model

    const Content = ({ label, read }: { label: string; read: () => number }) => {
      log.push(label, read())
      return <p>{label}</p>
    }

    const Forward = ({ read }: { read: () => number }) => {
      log.push("forward")
      return <Content label="forwarded" read={read} />
    }

    const App = () => {
      log.push("parent")
      const source = retain(model)
      retained = source
      const read = () => use((current) => source.read(current))

      return (
        <>
          <Content label="direct" read={read} />
          <Forward read={read} />
        </>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByText("direct")).toBeInTheDocument()
    expect(screen.getByText("forwarded")).toBeInTheDocument()
    expect(log).toStrictEqual(["parent", "direct", initial, "forward", "forwarded", initial])

    act(() => {
      retained.write(changed)
    })

    expect(log).toStrictEqual([
      "parent",
      "direct",
      initial,
      "forward",
      "forwarded",
      initial,
      "direct",
      changed,
      "forwarded",
      changed,
    ])
  },
)
