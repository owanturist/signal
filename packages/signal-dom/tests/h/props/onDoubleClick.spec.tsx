import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

describe("event-handler", () => {
  it("maps the callback to the native double-click event", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    render(
      <button type="button" onDoubleClick={() => log.push("double")}>
        click
      </button>,
    )

    expect(log).toStrictEqual([])

    await user.dblClick(screen.getByRole("button", { name: "click" }))

    expect(log).toStrictEqual(["double"])
  })
})
