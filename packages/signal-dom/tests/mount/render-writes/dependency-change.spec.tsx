import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

it("rejects a render loop at the update limit", () => {
  const count = Signal(0)

  const App = () => {
    count.write(use(count) + 1)

    return <div />
  }

  const root = mount(<App />)

  expect(() => act(root, () => undefined)).toThrow("Too many renders")

  root.unmount()
})
