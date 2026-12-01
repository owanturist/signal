import { Signal } from "@owanturist/signal"
import { type Child, keyed, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../../helpers"

it("cleans removed components after reordering and remaining components on unmount", () => {
  const log: Array<string> = []

  const Content = ({ label }: { label: string }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p>{label}</p>
  }

  const first = keyed("first", () => <Content label="first" />)
  const second = keyed("second", () => <Content label="second" />)
  const source = Signal<Child>([first, second])

  const { act, unmount } = render(source)

  expect(screen.getByText("first")).toBeInTheDocument()
  expect(screen.getByText("second")).toBeInTheDocument()
  expect(log).toStrictEqual(["start:first", "start:second"])

  act(() => {
    source.write([second, first])
  })

  act(() => {
    source.write([second])
  })

  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["start:first", "start:second", "stop:first"])

  unmount()

  expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
})
