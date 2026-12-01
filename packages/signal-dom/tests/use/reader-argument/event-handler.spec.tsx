import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

it("reads current sources without subscribing the component", async ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)
  const user = userEvent.setup()

  const Content = () => {
    log.push("render")
    return (
      <button
        type="button"
        onClick={() =>
          log.push(
            use((current) => {
              expect(current).toBe(monitor)
              return source.read(current)
            }),
          )
        }
      >
        Read
      </button>
    )
  }

  const { act } = render(<Content />)

  expect(log).toStrictEqual(["render"])

  await user.click(screen.getByRole("button", { name: "Read" }))

  expect(log).toStrictEqual(["render", 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", 1])

  await user.click(screen.getByRole("button", { name: "Read" }))

  expect(log).toStrictEqual(["render", 1, 2])
})
