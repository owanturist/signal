import { Signal } from "@owanturist/signal"
import { use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../../helpers"

const Counter = ({ label }: { label: string }) => {
  const count = useRef(() => Signal(0))

  return (
    <button type="button" onClick={() => count.write((value) => value + 1)}>
      {label}:{use(count)}
    </button>
  )
}

it("updates props while retaining the child's state", async () => {
  const user = userEvent.setup()
  const label = Signal("a")

  const App = () => (
    <div>
      <Counter label={use(label)} />
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0")

  await user.click(screen.getByRole("button", { name: "a:0" }))

  expect(text(root)).toBe("a:1")

  act(() => {
    label.write("b")
  })
  expect(text(root)).toBe("b:1")

  unmount()
})
