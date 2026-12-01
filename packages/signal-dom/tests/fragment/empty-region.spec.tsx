import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

import { render } from "../helpers"

it("preserves an empty fragment's position when it becomes visible", () => {
  const active = Signal(false)

  const Middle = () => <>{use(active) && <span>middle</span>}</>

  const { act, container, unmount } = render(
    <div>
      before
      <Middle />
      after
    </div>,
  )

  expect(container.textContent).toBe("beforeafter")

  act(() => {
    active.write(true)
  })

  expect(container.textContent).toBe("beforemiddleafter")

  act(() => {
    active.write(false)
  })

  expect(container.textContent).toBe("beforeafter")

  unmount()
})
