import { Signal } from "@owanturist/signal"
import { keyed, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

const ROW_LABEL = /^[ab]$/u

it("moves keyed component ranges and cleans up only removed components", () => {
  const log: Array<string> = []

  const items = Signal(["a", "b"])

  const Content = ({ label }: { label: string }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <span>{label}</span>
  }

  const Row = ({ label }: { label: string }) => <Content label={label} />

  const App = () => <div>{use(items).map((item) => keyed(item, () => <Row label={item} />))}</div>

  const { act, container, unmount } = render(<App />)

  expect(container.textContent).toBe("ab")
  expect(log).toStrictEqual(["start:a", "start:b"])

  const first = screen.getByText("a")
  const second = screen.getByText("b")

  act(() => {
    items.write(["b", "a"])
  })

  expect(container.textContent).toBe("ba")
  expect(screen.getAllByText(ROW_LABEL)[0]).toBe(second)
  expect(screen.getAllByText(ROW_LABEL)[1]).toBe(first)
  expect(log).toStrictEqual(["start:a", "start:b"])

  act(() => {
    items.write(["b"])
  })

  expect(container.textContent).toBe("b")
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

  unmount()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
})
