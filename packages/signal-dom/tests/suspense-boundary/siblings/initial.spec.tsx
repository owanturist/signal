import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("waits for all pending siblings before committing their DOM, refs, and effects", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const firstRef = Signal<Element | null>(null)
  const secondRef = Signal<Element | null>(null)

  const Content = ({
    promise,
    element,
  }: {
    promise: Promise<string>
    element: typeof firstRef
  }) => {
    const label = use(promise)

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p ref={element}>{label}</p>
  }

  const { act, unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content promise={first.promise} element={firstRef} />
      <Content promise={second.promise} element={secondRef} />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.queryByText("second")).not.toBeInTheDocument()
  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])

  await act(async () => {
    first.resolve("first")
    await first.promise
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(screen.queryByText("first")).not.toBeInTheDocument()
  expect(screen.queryByText("second")).not.toBeInTheDocument()
  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual([])

  await act(async () => {
    second.resolve("second")
    await second.promise
  })

  expect(screen.queryByText("loading")).not.toBeInTheDocument()
  expect(firstRef.read(monitor)).toBe(screen.getByText("first"))
  expect(secondRef.read(monitor)).toBe(screen.getByText("second"))
  expect(log).toStrictEqual(["start:first", "start:second"])

  unmount()

  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
})
