import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render } from "../../../helpers"

it("retains committed DOM, refs, and hooks while suspended and keeps committed effect closures", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const user = userEvent.setup()
  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)
  const label = Signal("first")
  const effectTick = Signal(0)
  const element = Signal<Element | null>(null)

  const Content = () => {
    const count = useRef(() => {
      log.push("init")

      return Signal(0)
    })
    const name = use(label)

    useEffect(() => {
      log.push(`effect:${name}:${use(effectTick)}`)
    }, [name])

    const value = use(use(promise))

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return (
      <button ref={element} type="button" onClick={() => count.write((value) => value + 1)}>
        {value}:{use(count)}
      </button>
    )
  }

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["init"])

  await act(async () => {
    first.resolve("first")
    await first.promise
  })

  const button = screen.getByRole("button", { name: "first:0" })

  expect(element.read(monitor)).toBe(button)
  expect(log).toStrictEqual(["init", "init", "effect:first:0", "start"])

  await user.click(button)

  expect(screen.getByRole("button", { name: "first:1" })).toBe(button)

  act(() => {
    promise.write(second.promise)
    label.write("second")
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(button).not.toBeInTheDocument()
  expect(button).toHaveTextContent("first:1")
  expect(element.read(monitor)).toBe(button)
  expect(log).toStrictEqual(["init", "init", "effect:first:0", "start"])

  act(() => {
    effectTick.write(1)
  })

  expect(log).toStrictEqual(["init", "init", "effect:first:0", "start", "effect:first:1"])

  await act(async () => {
    second.resolve("second")
    await second.promise
  })

  expect(screen.getByRole("button", { name: "second:1" })).toBe(button)
  expect(element.read(monitor)).toBe(button)
  expect(log).toStrictEqual([
    "init",
    "init",
    "effect:first:0",
    "start",
    "effect:first:1",
    "effect:second:1",
  ])

  unmount()

  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([
    "init",
    "init",
    "effect:first:0",
    "start",
    "effect:first:1",
    "effect:second:1",
    "stop",
  ])
})

it("applies conditional hook cleanup only when a retry commits", async () => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)
  const active = Signal(true)

  const Content = () => {
    const value = use(use(promise))

    if (use(active)) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])
    }

    return <p>{value}</p>
  }

  const { act } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  await act(async () => {
    first.resolve("first")
    await first.promise
  })

  expect(screen.getByText("first")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  act(() => {
    promise.write(second.promise)
    active.write(false)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(log).toStrictEqual(["start"])

  await act(async () => {
    second.resolve("second")
    await second.promise
  })

  expect(screen.getByText("second")).toBeInTheDocument()
  expect(log).toStrictEqual(["start", "stop"])
})
