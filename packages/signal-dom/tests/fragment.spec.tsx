// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import { keyed, read, snapshot, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"

const FRAGMENT_LABEL = /^(?:before\||\|after|[ab])$/u

it("flattens nested child arrays in the DOM and snapshots", () => {
  const { container, root, unmount } = render(
    <div>{["a", [<span>b</span>, null, false, true, undefined, 2]]}</div>,
  )

  expect(container.textContent).toBe("ab2")
  expect(snapshot(root)).toStrictEqual({
    tag: "div",
    props: {},
    children: ["a", { tag: "span", props: {}, children: ["b"] }, "2"],
  })

  unmount()

  expect(container.childNodes).toHaveLength(0)
})

it("moves keyed fragments as groups and preserves their component state", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const labels = Signal(["a", "b"])

  const Counter = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{read(count)}
      </button>
    )
  }

  const App = () => (
    <>
      <span>before|</span>
      {read(labels).map((label) =>
        keyed(label, () => (
          <>
            <Counter label={label} />
            <span>{label}</span>
          </>
        )),
      )}
      <span>|after</span>
    </>
  )

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("before|a:0ab:0b|after")
  expect(screen.getAllByText(FRAGMENT_LABEL)).toHaveLength(4)
  expect(log).toStrictEqual(["start:a", "start:b"])

  const second = screen.getByRole("button", { name: "b:0" })

  await user.click(second)
  act(() => {
    labels.write(["b", "a"])
  })

  const [first] = screen.getAllByRole("button")
  expect(first).toBe(second)
  expect(container.textContent).toBe("before|b:1ba:0a|after")
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(() => {
    labels.write(["b"])
  })

  expect(container.textContent).toBe("before|b:1b|after")
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})

it("preserves an empty fragment's position when it becomes visible", () => {
  const active = Signal(false)

  const Middle = () => <>{read(active) && <span>middle</span>}</>

  const { act, container, unmount } = render(
    <div>
      before
      <Middle />
      after
    </div>,
  )

  expect(container.textContent).toBe("beforeafter")

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("beforemiddleafter")

  act(() => {
    active.write(false)
  })

  expect(container.textContent).toBe("beforeafter")

  unmount()
})
