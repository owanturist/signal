import { Signal } from "@owanturist/signal"
import { type Node, keyed, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

describe("replacement", () => {
  it("disposes component content when the source switches to text, a fragment, and empty", async () => {
    const log: Array<string> = []

    const Content = () => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])
      return <p>component</p>
    }

    const source = Signal<Node>(<Content />)

    const { act, container } = render(<section aria-label="Preview">{source}</section>)

    expect(screen.getByText("component")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    await act(() => source.write("text"))

    expect(container).toHaveTextContent("text")
    expect(log).toStrictEqual(["start", "stop"])

    await act(() => source.write([<span>first</span>, <span>second</span>]))

    expect(container).toHaveTextContent("firstsecond")
    expect(log).toStrictEqual(["start", "stop"])

    await act(() => source.write(null))

    expect(screen.getByRole("region", { name: "Preview" })).toBeEmptyDOMElement()
    expect(log).toStrictEqual(["start", "stop"])
  })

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
    const source = Signal([first, second])

    const { act } = render(source)

    expect(screen.getAllByRole("button")).toHaveLength(2)
    expect(screen.getAllByRole("button")[0]).toHaveTextContent("first:0")
    expect(screen.getAllByRole("button")[1]).toHaveTextContent("second:0")
    expect(log).toStrictEqual(["start:first", "start:second"])

    const button = screen.getByRole("button", { name: "first:0" })

    await user.click(button)

    expect(screen.getByRole("button", { name: "first:1" })).toBe(button)

    await act(() => {
      source.write([second, first])
    })

    expect(screen.getAllByRole("button")).toHaveLength(2)
    expect(screen.getAllByRole("button")[0]).toHaveTextContent("second:0")
    expect(screen.getAllByRole("button")[1]).toHaveTextContent("first:1")
    expect(screen.getByRole("button", { name: "first:1" })).toBe(button)
    expect(log).toStrictEqual(["start:first", "start:second"])
  })
})

describe("unmount", () => {
  it("cleans removed components after reordering and remaining components on unmount", async () => {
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
    const source = Signal([first, second])

    const { act, unmount } = render(source)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["start:first", "start:second"])

    await act(() => {
      source.write([second, first])
    })

    await act(() => {
      source.write([second])
    })

    expect(screen.queryByText("first")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["start:first", "start:second", "stop:first"])

    unmount()

    expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
  })
})
