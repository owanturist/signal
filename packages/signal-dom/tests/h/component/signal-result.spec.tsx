import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("update", () => {
  it("updates the returned signal's output without rendering the component", async () => {
    const log: Array<string> = []

    const source = Signal("first")

    const Content = () => {
      log.push("render")

      return source
    }

    const { act } = render(
      <output aria-label="Value">
        <Content />
      </output>,
    )

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("first")
    expect(log).toStrictEqual(["render"])

    await act(() => {
      source.write("second")
    })

    expect(screen.getByRole("status", { name: "Value" })).toHaveTextContent("second")
    expect(log).toStrictEqual(["render"])
  })
})
