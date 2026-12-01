import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

describe("event-handler", () => {
  it("passes the native input and current value to the handler", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const { unmount } = render(
      <input
        aria-label="Message"
        onInput={function (this: HTMLInputElement, event: Event) {
          expect(event.currentTarget).toBe(this)
          expect(this).toBe(screen.getByRole("textbox", { name: "Message" }))
          log.push(this.value)
        }}
      />,
    )

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Message" }).value).toBe("")
    expect(log).toStrictEqual([])

    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Message" })

    await user.type(input, "hello")

    expect(log).toStrictEqual(["h", "he", "hel", "hell", "hello"])

    unmount()
  })
})
