import { Signal } from "@owanturist/signal"
import { useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("assigns the signal before effects run", ({ monitor }) => {
  const log: Array<HTMLDivElement | null> = []

  const ref = Signal<HTMLDivElement | null>(null)

  const App = () => {
    useEffect(() => {
      log.push(ref.read(monitor))
    }, [])

    return <div ref={ref}>ready</div>
  }

  render(<App />)

  expect(log).toStrictEqual([screen.getByText("ready")])
})
