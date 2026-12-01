import { Signal } from "@owanturist/signal"
import { ErrorBoundary, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../helpers"

describe("update", () => {
  it("shows the fallback when a bound property read fails", () => {
    const log: Array<string> = []

    const title = Signal<unknown>("ready")

    const Content = () => {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return (
        <button type="button" title={title}>
          action
        </button>
      )
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <Content />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("button", { name: "action" })).toHaveAttribute("title", "ready")
    expect(log).toStrictEqual(["start"])

    act(() => {
      title.write({
        toString() {
          throw new Error("property failed")
        },
      })
    })

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["start", "stop"])
  })
})
