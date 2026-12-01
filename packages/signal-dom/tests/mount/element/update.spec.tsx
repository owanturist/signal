import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("updates the DOM automatically in a microtask", async () => {
  const count = Signal(0)

  const App = () => use(count)

  const { container, unmount } = render(<App />)

  expect(container.textContent).toBe("0")

  count.write(1)

  expect(container.textContent).toBe("0")

  await Promise.resolve()

  expect(container.textContent).toBe("1")

  unmount()
})
