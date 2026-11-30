// @vitest-environment happy-dom

import { Signal } from "@owanturist/signal"
import { keyed, mount, read, useEffect, useRef } from "@owanturist/signal-dom"

it("flattens nested child arrays in the DOM and snapshots", () => {
  const container = document.createElement("main")

  const root = mount(
    <div>{["a", [<span>b</span>, null, false, true, undefined, 2]]}</div>,
    container,
  )

  expect(container.textContent).toBe("ab2")
  expect(root.tree()).toStrictEqual({
    tag: "div",
    props: {},
    children: ["a", { tag: "span", props: {}, children: ["b"] }, "2"],
  })

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
})

it("moves keyed fragments as groups and preserves their component state", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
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

  const root = mount(<App />, container)

  expect(container.textContent).toBe("before|a:0ab:0b|after")
  expect(container.querySelectorAll("span")).toHaveLength(4)
  expect(log).toStrictEqual(["start:a", "start:b"])

  const [, second] = container.querySelectorAll("button")

  second?.click()
  labels.write(["b", "a"])
  root.flush()

  const [first] = container.querySelectorAll("button")
  expect(first).toBe(second)
  expect(container.textContent).toBe("before|b:1ba:0a|after")
  expect(log).toStrictEqual(["start:a", "start:b"])

  labels.write(["b"])
  root.flush()

  expect(container.textContent).toBe("before|b:1b|after")
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  root.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})

it("preserves an empty fragment's position when it becomes visible", () => {
  const container = document.createElement("main")
  const active = Signal(false)

  const Middle = () => <>{read(active) && <span>middle</span>}</>

  const root = mount(
    <div>
      before
      <Middle />
      after
    </div>,
    container,
  )

  expect(container.textContent).toBe("beforeafter")

  active.write(true)
  root.flush()

  expect(container.textContent).toBe("beforemiddleafter")

  active.write(false)
  root.flush()

  expect(container.textContent).toBe("beforeafter")

  root.unmount()
})
