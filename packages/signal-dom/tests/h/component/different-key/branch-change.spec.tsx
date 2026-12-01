import { Signal } from "@owanturist/signal"
import { act, keyed, mount, use, useEffect, useRef } from "@owanturist/signal-dom"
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

it("cleans up the old instance and initializes a fresh one", () => {
  const log: Array<string> = []

  const active = Signal(true)

  const Child = ({ label }: { label: string }) => {
    const initial = useRef(() => {
      log.push(`init:${label}`)

      return label
    })

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return (
      <div>
        {label}:{initial}
      </div>
    )
  }

  const App = () => {
    if (use(active)) {
      return keyed("active", () => <Child label="active" />)
    }

    return keyed("inactive", () => <Child label="inactive" />)
  }

  const root = mount(<App />)

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual(["init:active", "start:active"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("inactive:inactive")
  expect(log).toStrictEqual([
    "init:active",
    "start:active",
    "init:inactive",
    "stop:active",
    "start:inactive",
  ])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("active:active")
  expect(log).toStrictEqual([
    "init:active",
    "start:active",
    "init:inactive",
    "stop:active",
    "start:inactive",
    "init:active",
    "stop:inactive",
    "start:active",
  ])

  root.unmount()

  expect(log).toStrictEqual([
    "init:active",
    "start:active",
    "init:inactive",
    "stop:active",
    "start:inactive",
    "init:active",
    "stop:inactive",
    "start:active",
    "stop:active",
  ])
})

it("discards edited state and remounts the child", async () => {
  const user = userEvent.setup()
  const id = Signal(1)
  const onUnmount = vi.fn()

  const Child = () => {
    useEffect(() => onUnmount, [])

    return <Counter label="count" />
  }

  const App = () => (
    <div>
      {keyed(use(id), () => (
        <Child />
      ))}
    </div>
  )

  const { act, root, unmount } = render(<App />)

  expect(text(root)).toBe("count:0")
  expect(onUnmount).not.toHaveBeenCalled()

  await user.click(screen.getByRole("button", { name: "count:0" }))

  expect(text(root)).toBe("count:1")
  expect(onUnmount).not.toHaveBeenCalled()

  act(() => {
    id.write(2)
  })
  expect(text(root)).toBe("count:0")
  expect(onUnmount).toHaveBeenCalledOnce()

  unmount()
})
