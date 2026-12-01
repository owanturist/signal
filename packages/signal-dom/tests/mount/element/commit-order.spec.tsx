import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("runs child and parent effects after the entire DOM is connected", ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const parentRef = Signal<HTMLDivElement | null>(null)

  const Child = () => {
    useEffect(() => {
      const parent = parentRef.read(monitor)

      log.push(`${parent?.isConnected}:${parent?.textContent}`)
    }, [])

    return <span>child</span>
  }

  const App = () => {
    useEffect(() => {
      log.push(container.textContent ?? "")
    }, [])

    return (
      <div ref={parentRef}>
        <Child />
        <span>sibling</span>
      </div>
    )
  }

  document.body.append(container)

  const { unmount } = render(<App />, { container })

  expect(container.textContent).toBe("childsibling")
  expect(log).toStrictEqual(["true:childsibling", "childsibling"])

  unmount()
  container.remove()
})

it("runs effect re-runs after DOM updates and cancels work on unmount", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const count = Signal(0)

  const App = () => {
    const value = use(count)

    useEffect(() => {
      log.push(`start:${value}:${container.textContent}`)

      return () => {
        log.push(`stop:${value}`)
      }
    }, [value])

    return <div>{value}</div>
  }

  const { act, unmount } = render(<App />, { container })

  expect(container.textContent).toBe("0")
  expect(log).toStrictEqual(["start:0:0"])

  act(() => {
    count.write(1)
  })

  expect(container.textContent).toBe("1")
  expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1"])

  act(() => {
    count.write(2)
    unmount()
  })

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:0:0", "stop:0", "start:1:1", "stop:1"])
})

it("waits for pending sibling renders before starting a newly active effect", () => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const active = Signal(false)
  const label = Signal("old")

  const First = () => {
    if (use(active)) {
      useEffect(() => {
        log.push(container.textContent ?? "")
      }, [])
    }

    return <span>{use(active) ? "open" : "closed"}</span>
  }

  const Second = () => <span>{use(label)}</span>

  const App = () => (
    <div>
      <First />
      <Second />
    </div>
  )

  const { act, unmount } = render(<App />, { container })

  expect(container.textContent).toBe("closedold")
  expect(log).toStrictEqual([])

  act(() => {
    active.write(true)
    label.write("new")
  })

  expect(container.textContent).toBe("opennew")
  expect(log).toStrictEqual(["opennew"])

  unmount()
})
