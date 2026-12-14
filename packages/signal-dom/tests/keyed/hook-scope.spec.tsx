import { Signal } from "@owanturist/signal"
import { keyed, mount, use, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render, text } from "../helpers"

const DUPLICATE_HOOK_IDENTITY_ERROR = new Error(
  'Duplicate hook identity ["counter","tests/keyed/hook-scope.spec.tsx:192:32","tests/keyed/hook-scope.spec.tsx:13:17","ref"]. Wrap repeated calls in "keyed" with a distinct key for each call.',
)

function useCounter() {
  const count = useRef(() => Signal(0))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

describe("component-render", () => {
  it("retains independent state for each custom hook call", async () => {
    const user = userEvent.setup()
    const App = () => {
      const menu = keyed("menu", () => useCounter())
      const dialog = keyed("dialog", () => useCounter())

      return (
        <div>
          <button type="button" onClick={menu.increment}>
            menu:{use(menu.count)}
          </button>
          <button type="button" onClick={dialog.increment}>
            dialog:{use(dialog.count)}
          </button>
        </div>
      )
    }

    const { root, unmount } = render(<App />)

    expect(text(root)).toBe("menu:0dialog:0")

    await user.click(screen.getByRole("button", { name: "menu:0" }))

    expect(text(root)).toBe("menu:1dialog:0")

    unmount()
  })

  it("retains independent state through nested scopes", async () => {
    const user = userEvent.setup()
    function usePair() {
      return [keyed("first", () => useCounter()), keyed("second", () => useCounter())] as const
    }

    const App = () => {
      const [left, right] = keyed("left", () => usePair())
      const [other] = keyed("right", () => usePair())

      return (
        <div>
          <button type="button" onClick={left.increment}>
            left:{use(left.count)}
          </button>
          <button type="button" onClick={right.increment}>
            right:{use(right.count)}
          </button>
          <button type="button" onClick={other.increment}>
            other:{use(other.count)}
          </button>
        </div>
      )
    }

    const { root, unmount } = render(<App />)

    expect(text(root)).toBe("left:0right:0other:0")

    await user.click(screen.getByRole("button", { name: "right:0" }))
    await user.click(screen.getByRole("button", { name: "other:0" }))
    await user.click(screen.getByRole("button", { name: "other:1" }))

    expect(text(root)).toBe("left:0right:1other:2")

    unmount()
  })
})

describe("reorder", () => {
  it("retains item state when items reorder", async () => {
    const user = userEvent.setup()
    const items = Signal([
      { id: 1, name: "a" },
      { id: 2, name: "b" },
    ])

    const App = () => (
      <div>
        {use(items).map((item) =>
          keyed(item.id, () => {
            const count = useRef(() => Signal(0))

            return (
              <button type="button" onClick={() => count.write((value) => value + 1)}>
                {item.name}:{use(count)}
              </button>
            )
          }),
        )}
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:0b:1")

    await act(() => {
      items.write((current) => [...current].reverse())
    })
    expect(text(root)).toBe("b:1a:0")

    await user.click(screen.getByRole("button", { name: "a:0" }))

    expect(text(root)).toBe("b:1a:1")

    unmount()
  })
})

describe("removal", () => {
  it("retains surviving item state and initializes a removed item afresh on return", async () => {
    const user = userEvent.setup()
    const items = Signal([
      { id: 1, name: "a" },
      { id: 2, name: "b" },
    ])

    const App = () => (
      <div>
        {use(items).map((item) =>
          keyed(item.id, () => {
            const count = useRef(() => Signal(0))

            return (
              <button type="button" onClick={() => count.write((value) => value + 1)}>
                {item.name}:{use(count)}
              </button>
            )
          }),
        )}
      </div>
    )

    const { act, root, unmount } = render(<App />)

    expect(text(root)).toBe("a:0b:0")

    await user.click(screen.getByRole("button", { name: "a:0" }))

    expect(text(root)).toBe("a:1b:0")

    await user.click(screen.getByRole("button", { name: "b:0" }))

    expect(text(root)).toBe("a:1b:1")

    await act(() => {
      items.write((current) => current.filter((item) => item.id !== 2))
    })

    expect(text(root)).toBe("a:1")

    await act(() => {
      items.write((current) => [...current, { id: 2, name: "b" }])
    })

    expect(text(root)).toBe("a:1b:0")

    unmount()
  })
})

describe("errors", () => {
  it("rejects the same custom hook identity twice in one scope", () => {
    const App = () => {
      for (const _value of [1, 2]) {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Exercise a duplicate hook identity from a repeated literal key.
        keyed("counter", () => useCounter())
      }

      return <div />
    }

    expect(() => mount(<App />)).toThrow(DUPLICATE_HOOK_IDENTITY_ERROR)
  })

  it("restores the following hook's identity after a caught callback error", async () => {
    const tick = Signal(0)
    const failure = new Error("failed")

    const App = () => {
      const current = use(tick)

      expect(() =>
        keyed(current, () => {
          throw failure
        }),
      ).toThrow(failure)

      return <p>{useRef(current)}</p>
    }

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()

    await act(() => tick.write(1))

    expect(screen.getByText("0")).toBeInTheDocument()
  })
})
