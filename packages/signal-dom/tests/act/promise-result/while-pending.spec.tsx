import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("continues rendering before the action settles", async () => {
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const { act } = render(<App />)

  expect(screen.getByText("0")).toBeInTheDocument()

  await act(async () => {
    count.write(1)
    await Promise.resolve()

    expect(screen.getByText("1")).toBeInTheDocument()

    count.write(2)
  })

  expect(screen.getByText("2")).toBeInTheDocument()
})
