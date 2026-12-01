import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("settles only the selected root's DOM updates", () => {
  const count = Signal(0)

  const App = () => <div>{use(count)}</div>

  const first = render(<App />)

  expect(first.container.textContent).toBe("0")

  const second = render(<App />)

  expect(second.container.textContent).toBe("0")

  first.act(() => {
    count.write(1)
  })

  expect(first.container.textContent).toBe("1")
  expect(second.container.textContent).toBe("0")

  second.act(() => undefined)

  expect(second.container.textContent).toBe("1")

  first.unmount()

  expect(first.container.childNodes).toHaveLength(0)
  expect(second.container.textContent).toBe("1")

  second.unmount()
})
