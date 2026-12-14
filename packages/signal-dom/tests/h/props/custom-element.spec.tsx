import { Signal } from "@owanturist/signal"
import { type NativeElementAttributes, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

declare module "@owanturist/signal-dom" {
  interface IntrinsicElements {
    "signal-dom-probe": NativeElementAttributes<HTMLElement>
    "signal-dom-updating-probe": NativeElementAttributes<HTMLElement>
  }
}

describe("initial", () => {
  it("connects custom elements with their properties and children already populated", ({
    monitor,
  }) => {
    const log: Array<string> = []

    const container = document.createElement("main")
    const ref = Signal<HTMLElement | null>(null)

    class Probe extends HTMLElement {
      public connectedCallback(): void {
        log.push(`${this.getAttribute("data-ready")}:${this.textContent}`)
      }
    }

    customElements.define("signal-dom-probe", Probe)
    document.body.append(container)

    const { unmount } = render(
      <signal-dom-probe ref={ref} data-ready="yes">
        child
      </signal-dom-probe>,
      { container },
    )

    expect(container).toHaveTextContent("child")
    expect(ref.read(monitor)).toBeInstanceOf(Probe)
    expect(ref.read(monitor)?.isConnected).toBe(true)
    expect(log).toStrictEqual(["yes:child"])

    unmount()
    container.remove()
  })
})

describe("update", () => {
  it("updates children before observed attributes and runs effects after both", async () => {
    const log: Array<string> = []

    const value = Signal("first")

    class Probe extends HTMLElement {
      public static observedAttributes = ["data-value"]
      public attributeChangedCallback(_name: string, _old: string | null, next: string): void {
        log.push(`${next}:${this.textContent}`)
      }
    }

    customElements.define("signal-dom-updating-probe", Probe)

    const App = () => {
      const current = use(value)
      useEffect(() => {
        log.push(`effect:${current}`)
      }, [current])
      return <signal-dom-updating-probe data-value={current}>{current}</signal-dom-updating-probe>
    }

    const { act } = render(<App />)

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:first", "effect:first"])

    await act(() => value.write("second"))

    expect(screen.getByText("second")).toBeInTheDocument()
    expect(log).toStrictEqual(["first:first", "effect:first", "second:second", "effect:second"])
  })
})
