import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../../helpers"

it("passes native targets through capture, target, and bubble phases in order", async () => {
  const log: Array<string> = []

  const user = userEvent.setup()

  render(
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: verifies native event propagation through a parent element.
    <fieldset
      aria-label="Event boundary"
      onClickCapture={function (this: HTMLFieldSetElement, event: Event) {
        expect(event.currentTarget).toBe(this)
        expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
        expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
        log.push("capture")
      }}
      onClick={function (this: HTMLFieldSetElement, event: Event) {
        expect(event.currentTarget).toBe(this)
        expect(this).toBe(screen.getByRole("group", { name: "Event boundary" }))
        expect(event.target).toBe(screen.getByRole("button", { name: "click" }))
        log.push("bubble")
      }}
    >
      <button type="button" onClick={() => log.push("target")}>
        click
      </button>
    </fieldset>,
  )

  expect(log).toStrictEqual([])

  await user.click(screen.getByRole("button", { name: "click" }))

  expect(log).toStrictEqual(["capture", "target", "bubble"])
})
