import { Signal } from "@owanturist/signal"
import {
  type Child,
  type Component,
  SuspenseBoundary,
  lazy,
  use,
  useEffect,
  useRef,
} from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render } from "../../helpers"

it("forwards props and children while preserving the loaded component's hooks", async () => {
  const log: Array<string> = []

  const module = deferred<{ default: Component<{ label: string; children: Child }> }>()
  const label = Signal("first")
  const user = userEvent.setup()

  const Content = ({ label, children }: { label: string; children: Child }) => {
    const count = useRef(() => {
      log.push("init")

      return Signal(0)
    })

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return (
      <section aria-label={label}>
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          {label}:{use(count)}
        </button>
        {children}
      </section>
    )
  }

  const LazyContent = lazy(() => module.promise)

  const App = () => (
    <SuspenseBoundary fallback={<p>loading</p>}>
      <LazyContent label={use(label)}>
        <p>details</p>
      </LazyContent>
    </SuspenseBoundary>
  )

  const { act, unmount } = render(<App />)

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    module.resolve({ default: Content })
    await module.promise
  })

  const button = screen.getByRole("button", { name: "first:0" })

  expect(screen.getByRole("region", { name: "first" })).toBeInTheDocument()
  expect(screen.getByText("details")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "start"])

  await user.click(button)

  expect(screen.getByRole("button", { name: "first:1" })).toBe(button)
  expect(log).toStrictEqual(["init", "start"])

  act(() => {
    label.write("second")
  })

  expect(screen.getByRole("button", { name: "second:1" })).toBe(button)
  expect(screen.getByRole("region", { name: "second" })).toBeInTheDocument()
  expect(screen.getByText("details")).toBeInTheDocument()
  expect(log).toStrictEqual(["init", "start"])

  unmount()

  expect(log).toStrictEqual(["init", "start", "stop"])
})
