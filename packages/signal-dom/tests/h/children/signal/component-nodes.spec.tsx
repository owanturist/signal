import { Signal } from "@owanturist/signal"
import { type Child, keyed, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

describe("replacement", () => {
  it("retains keyed component lifecycles across reordering", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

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
          {label}:{count}
        </button>
      )
    }

    const first = keyed("first", () => <Counter label="first" />)
    const second = keyed("second", () => <Counter label="second" />)
    const source = Signal<Child>([first, second])

    const { act } = render(source)

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toStrictEqual([
      "first:0",
      "second:0",
    ])
    expect(log).toStrictEqual(["start:first", "start:second"])

    const button = screen.getByRole("button", { name: "first:0" })

    await user.click(button)

    expect(screen.getByRole("button", { name: "first:1" })).toBe(button)

    act(() => {
      source.write([second, first])
    })

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toStrictEqual([
      "second:0",
      "first:1",
    ])
    expect(screen.getByRole("button", { name: "first:1" })).toBe(button)
    expect(log).toStrictEqual(["start:first", "start:second"])
  })
})

describe("unmount", () => {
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
})
