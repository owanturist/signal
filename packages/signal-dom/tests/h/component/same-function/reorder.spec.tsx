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

it("keeps unkeyed children's state at their index within the same type", async () => {
  const user = userEvent.setup()
  const labels = Signal(["a", "b"])

  const App = () => (
    <div>
      {use(labels).map((label) => (
        <Counter label={label} />
      ))}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("a:0b:0")

  await user.click(screen.getByRole("button", { name: "b:0" }))

  expect(text(root)).toBe("a:0b:1")

  act(() => {
    labels.write(["b", "a"])
  })
  expect(text(root)).toBe("b:0a:1")

  // removing the first item keeps the first instance and drops the second
  act(() => {
    labels.write(["a"])
  })
  expect(text(root)).toBe("a:0")

  // adding a second item creates a fresh instance at the second index
  act(() => {
    labels.write(["a", "b"])
  })
  expect(text(root)).toBe("a:0b:0")

  unmount()
})

it("keeps unkeyed children of different types when their array positions change", async () => {
  const user = userEvent.setup()
  const isReversed = Signal(false)

  const OtherCounter = ({ label }: { label: string }) => <Counter label={label} />

  const App = () => (
    <div>
      {use(isReversed)
        ? [<OtherCounter label="other" />, "|", <Counter label="count" />]
        : [<Counter label="count" />, "|", <OtherCounter label="other" />]}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("count:0|other:0")

  await user.click(screen.getByRole("button", { name: "count:0" }))

  expect(text(root)).toBe("count:1|other:0")

  await user.click(screen.getByRole("button", { name: "other:0" }))

  expect(text(root)).toBe("count:1|other:1")

  await user.click(screen.getByRole("button", { name: "other:1" }))

  expect(text(root)).toBe("count:1|other:2")

  act(() => {
    isReversed.write(true)
  })
  expect(text(root)).toBe("other:2|count:1")

  act(() => {
    isReversed.write(false)
  })
  expect(text(root)).toBe("count:1|other:2")

  unmount()
})
