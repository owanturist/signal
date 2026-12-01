import { Signal } from "@owanturist/signal"
import { snapshot, use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("allows repeated disposal without repeating cleanup", () => {
  const log: Array<string> = []

  const App = () => {
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <div>hello</div>
  }

  const { container, unmount } = render(<App />)

  expect(container.textContent).toBe("hello")
  expect(log).toStrictEqual(["start"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start", "stop"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start", "stop"])
})

it("unmounts an existing root before mounting another in the same container", () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = ({ label }: { label: string }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return (
      <div>
        {label}:{use(count)}
      </div>
    )
  }

  const first = render(<App label="first" />)
  const { container } = first

  expect(container.textContent).toBe("first:0")
  expect(log).toStrictEqual(["start:first"])

  count.write(1)

  const second = render(<App label="second" />, { container })

  expect(container.textContent).toBe("second:1")
  expect(snapshot(first.root)).toBeNull()
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

  first.act(() => {
    first.unmount()
  })
  second.act(() => {
    count.write(2)
  })

  expect(container.textContent).toBe("second:2")
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second"])

  second.unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:first", "stop:first", "start:second", "stop:second"])
})
