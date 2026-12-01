import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it("patches attributes and reflected properties without rendering the component", () => {
  const log: Array<string> = []

  const label = Signal("first")
  const count = Signal(0)
  const disabled = Signal((monitor) => count.read(monitor) === 0)
  const hidden = Signal(false)

  const App = () => {
    log.push("render")

    return (
      <button
        type="button"
        title={label}
        class={label}
        disabled={disabled}
        aria-hidden={hidden}
        data-count={count}
      >
        click
      </button>
    )
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "click" }).outerHTML).toBe(
    '<button type="button" title="first" class="first" disabled="" aria-hidden="false" data-count="0">click</button>',
  )
  expect(log).toStrictEqual(["render"])

  const element = screen.getByRole<HTMLButtonElement>("button", { name: "click" })

  act(() => {
    label.write("second")
    count.write(2)
    hidden.write(true)
  })

  expect(screen.getByRole<HTMLButtonElement>("button", { hidden: true })).toBe(element)
  expect(element?.outerHTML).toBe(
    '<button type="button" title="second" class="second" aria-hidden="true" data-count="2">click</button>',
  )
  expect(element?.disabled).toBe(false)
  expect(log).toStrictEqual(["render"])

  unmount()
})
