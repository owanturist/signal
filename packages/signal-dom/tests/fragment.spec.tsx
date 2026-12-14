import { Signal } from "@owanturist/signal"
import { keyed, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "./helpers"

const FRAGMENT_LABEL = /^(?:before\||\|after|[ab])$/u

describe("changed-identity", () => {
  it("cleans only a removed group's components after reordering and cleans survivors on unmount", async () => {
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

    expect(container).toHaveTextContent("before|aabb|after")
    expect(log).toStrictEqual(["start:a", "start:b"])

    await act(() => {
      labels.write(["b", "a"])
    })

    expect(container).toHaveTextContent("before|bbaa|after")

    await act(() => {
      labels.write(["b"])
    })

    expect(container).toHaveTextContent("before|bb|after")
    expect(log).toStrictEqual(["start:a", "start:b", "stop:a"])

    unmount()

    expect(container.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["start:a", "start:b", "stop:a", "stop:b"])
  })
})

describe("reorder", () => {
  it("moves each keyed group together and retains component state", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()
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
          {label}:{use(count)}
        </button>
      )
    }

    const App = () => (
      <>
        <span>before|</span>
        {use(labels).map((label) =>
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

    const { act, container } = render(<App />)

    expect(container).toHaveTextContent("before|a:0ab:0b|after")
    expect(screen.getAllByText(FRAGMENT_LABEL)).toHaveLength(4)
    expect(log).toStrictEqual(["start:a", "start:b"])

    const second = screen.getByRole("button", { name: "b:0" })

    await user.click(second)
    await act(() => {
      labels.write(["b", "a"])
    })

    const [first] = screen.getAllByRole("button")
    expect(first).toBe(second)
    expect(container).toHaveTextContent("before|b:1ba:0a|after")
    expect(log).toStrictEqual(["start:a", "start:b"])
  })
})

describe("empty-region", () => {
  it("moves an empty keyed fragment and reveals content at its new position", async () => {
    const reversed = Signal(false)
    const visible = Signal(false)

    const App = () => {
      const empty = keyed("empty", () => <>{use(visible) && <span>revealed</span>}</>)
      const full = keyed("full", () => (
        <>
          <span>fixed</span>
        </>
      ))
      return (
        <section aria-label="Preview">
          before{use(reversed) ? [full, empty] : [empty, full]}after
        </section>
      )
    }

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("beforefixedafter")

    const fixed = screen.getByText("fixed")

    await act(() => reversed.write(true))

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("beforefixedafter")

    await act(() => visible.write(true))

    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent(
      "beforefixedrevealedafter",
    )
    expect(screen.getByText("fixed")).toBe(fixed)
  })

  it("preserves an empty fragment's position when it becomes visible", async () => {
    const active = Signal(false)

    const Middle = () => <>{use(active) && <span>middle</span>}</>

    const { act, container, unmount } = render(
      <div>
        before
        <Middle />
        after
      </div>,
    )

    expect(container).toHaveTextContent("beforeafter")

    await act(() => {
      active.write(true)
    })

    expect(container).toHaveTextContent("beforemiddleafter")

    await act(() => {
      active.write(false)
    })

    expect(container).toHaveTextContent("beforeafter")

    unmount()
  })
})
