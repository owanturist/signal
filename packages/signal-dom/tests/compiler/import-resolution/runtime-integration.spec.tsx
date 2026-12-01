import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: verifies compiled namespace imports
import * as dom from "@owanturist/signal-dom"
import { act, mount, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

// biome-ignore lint/performance/noNamespaceImport: verifies imported helper namespaces
import * as hooks from "../../fixtures/hooks"
import { useCounter as counter, usePair } from "../../fixtures/hooks"
import { render, text } from "../../helpers"

it("gives separate scopes to imported aliases and nested custom helpers", async () => {
  const user = userEvent.setup()
  const App = () => {
    const left = counter()
    const [middle, right] = usePair()

    return (
      <div>
        <button type="button" onClick={left.increment}>
          left:{use(left.count)}
        </button>
        <button type="button" onClick={middle.increment}>
          middle:{use(middle.count)}
        </button>
        <button type="button" onClick={right.increment}>
          right:{use(right.count)}
        </button>
      </div>
    )
  }

  const { root, unmount } = render(<App />)

  expect(text(root)).toBe("left:0middle:0right:0")

  await user.click(screen.getByRole("button", { name: "middle:0" }))
  await user.click(screen.getByRole("button", { name: "right:0" }))
  await user.click(screen.getByRole("button", { name: "right:1" }))

  expect(text(root)).toBe("left:0middle:1right:2")

  unmount()
})

it("preserves independent hook state through namespace imports", () => {
  const tick = Signal(0)

  const App = () => {
    use(tick)

    const label = dom.useRef("count")
    const count = hooks.useCounter(1)
    // biome-ignore lint/complexity/useLiteralKeys: verifies computed string properties
    // biome-ignore lint/performance/noDynamicNamespaceImportAccess: verifies computed string properties
    const other = hooks["useCounter"](2)

    return (
      <div>
        {label}:{use(count.count)}:{use(other.count)}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("count:1:2")

  act(root, () => {
    tick.write(1)
  })

  expect(text(root)).toBe("count:1:2")

  root.unmount()
})
