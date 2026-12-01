import { Signal } from "@owanturist/signal"

import { render } from "../../helpers"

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

    expect(container.textContent).toBe("child")
    expect(ref.read(monitor)).toBeInstanceOf(Probe)
    expect(ref.read(monitor)?.isConnected).toBe(true)
    expect(log).toStrictEqual(["yes:child"])

    unmount()
    container.remove()
  })
})
