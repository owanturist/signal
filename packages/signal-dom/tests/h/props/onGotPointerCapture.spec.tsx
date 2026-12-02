import { fireEvent, screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("event-handler", () => {
  it("preserves capture-before-bubble order for the native event", () => {
    const log: Array<string> = []

    const { container, unmount } = render(
      <section
        aria-label="Pointer target"
        onGotPointerCapture={() => log.push("got")}
        onGotPointerCaptureCapture={() => log.push("capture")}
      />,
    )

    expect(container).toHaveTextContent("")
    expect(log).toStrictEqual([])

    const element = screen.getByRole("region", { name: "Pointer target" })

    fireEvent.gotPointerCapture(element)

    expect(log).toStrictEqual(["capture", "got"])

    unmount()
  })
})
