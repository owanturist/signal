import { Signal } from "@owanturist/signal"
import { keyed, use, useEffect } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("cleans only a removed group's components after reordering and cleans survivors on unmount", () => {
  const log: Array<string> = []

  const labels = Signal(["a", "b"])

  const Content = ({ label }: { label: string }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p>{label}</p>
  }

  const App = () => (
    <>
      <span>before|</span>
      {use(labels).map((label) =>
        keyed(label, () => (
          <>
            <Content label={label} />
            <span>{label}</span>
          </>
        )),
      )}
      <span>|after</span>
    </>
  )

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("before|aabb|after")
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(() => {
    labels.write(["b", "a"])
  })

  expect(container.textContent).toBe("before|bbaa|after")

  act(() => {
    labels.write(["b"])
  })

  expect(container.textContent).toBe("before|bb|after")
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})
