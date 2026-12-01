import { Signal } from "@owanturist/signal"
import { type Child, act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../../../helpers"

it("skips hidden children, cleans up removed children, and initializes them on reveal", () => {
  const log: Array<string> = []

  const isOpen = Signal(false)
  const tick = Signal(0)

  const Content = () => {
    log.push("render")

    const label = useRef(() => {
      log.push("init")

      return "child"
    })

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <span>{label}</span>
  }

  const Conditional = ({ open, children }: { open: boolean; children: Child }) =>
    open ? <div>{children}</div> : null

  const App = () => {
    use(tick)

    return (
      <Conditional open={use(isOpen)}>
        <Content />
      </Conditional>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  // creating child nodes again while hidden still does not render or initialize them
  act(root, () => {
    tick.write(1)
  })
  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  act(root, () => {
    isOpen.write(true)
  })
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start"])

  act(root, () => {
    isOpen.write(false)
  })
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop"])

  act(root, () => {
    isOpen.write(true)
  })
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start"])

  root.unmount()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start", "stop"])
})

it("retains surviving unkeyed positions and initializes readded positions afresh", async () => {
  const user = userEvent.setup()
  const labels = Signal(["b", "a"])

  const Counter = ({ label }: { label: string }) => {
    const count = useRef(() => Signal(0))

    return (
      <button type="button" onClick={() => count.write((value) => value + 1)}>
        {label}:{use(count)}
      </button>
    )
  }

  const App = () => (
    <div>
      {use(labels).map((label) => (
        <Counter label={label} />
      ))}
    </div>
  )

  const { act, container } = render(<App />)

  expect(container.textContent).toBe("b:0a:0")

  await user.click(screen.getByRole("button", { name: "a:0" }))

  expect(container.textContent).toBe("b:0a:1")

  act(() => {
    labels.write(["a"])
  })

  expect(container.textContent).toBe("a:0")

  act(() => {
    labels.write(["a", "b"])
  })

  expect(container.textContent).toBe("a:0b:0")
})
