import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("retains state and DOM at each unkeyed position", async () => {
  const user = userEvent.setup()
  const items = Signal(["a", "b"])

  const Row = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{use(count)}
      </button>
    )
  }

  const App = () => (
    <div>
      {use(items).map((item) => (
        <Row label={item} />
      ))}
    </div>
  )

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("a:0b:0")

  const first = screen.getByRole("button", { name: "a:0" })
  const second = screen.getByRole("button", { name: "b:0" })

  await user.click(first)

  expect(container.textContent).toBe("a:1b:0")

  act(() => {
    items.write(["b", "a"])
  })

  expect(container.textContent).toBe("b:1a:0")
  expect(screen.getAllByRole("button")[0]).toBe(first)
  expect(screen.getAllByRole("button")[1]).toBe(second)

  unmount()
})
