import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { fireEvent } from "@testing-library/dom"

import { render } from "../../../helpers"

it("keeps reads untracked even when dispatched by an effect", ({ monitor }) => {
  const log: Array<number> = []

  const source = Signal(0)
  const ref = Signal<HTMLButtonElement | null>(null)

  const App = () => {
    useEffect(() => {
      fireEvent.click(ref.read(monitor)!)
    }, [])

    return (
      <button
        type="button"
        ref={ref}
        onClick={() => {
          expect(use((current) => current)).toBe(monitor)
          log.push(use(source))
        }}
      >
        click
      </button>
    )
  }

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("click")
  expect(log).toStrictEqual([0])

  act(() => {
    source.write(1)
  })

  expect(log).toStrictEqual([0])

  fireEvent.click(ref.read(monitor)!)

  expect(log).toStrictEqual([0, 1])

  unmount()
})
