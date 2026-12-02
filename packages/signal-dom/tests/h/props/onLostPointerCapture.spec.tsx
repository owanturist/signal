import { fireEvent, screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("event-handler", () => {
  it("preserves the native event name", () => {
    const log: Array<string> = []

    const { container, unmount } = render(
      <section aria-label="Pointer target" onLostPointerCapture={() => log.push("lost")} />,
    )

    expect(container).toHaveTextContent("")
    expect(log).toStrictEqual([])

    const element = screen.getByRole("region", { name: "Pointer target" })

    fireEvent.lostPointerCapture(element)

    expect(log).toStrictEqual(["lost"])

    unmount()
  })
})
