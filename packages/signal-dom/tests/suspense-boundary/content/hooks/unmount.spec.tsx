import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("cleans up retained content and its fallback when unmounted while suspended", async ({
  monitor,
}) => {
  const log: Array<string> = []

  const first = deferred<string>()
  const second = deferred<string>()
  const promise = Signal(first.promise)
  const element = Signal<Element | null>(null)

  const Content = () => {
    const value = use(use(promise))

    useEffect(() => {
      log.push("start:content")

      return () => {
        log.push("stop:content")
      }
    }, [])

    return <p ref={element}>{value}</p>
  }

  const Fallback = () => {
    useEffect(() => {
      log.push("start:fallback")

      return () => {
        log.push("stop:fallback")
      }
    }, [])

    return <p>loading</p>
  }

  const { act, container, unmount } = render(
    <SuspenseBoundary fallback={<Fallback />}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["start:fallback"])

  await act(async () => {
    first.resolve("ready")
    await first.promise
  })

  const content = screen.getByText("ready")

  expect(element.read(monitor)).toBe(content)
  expect(log).toStrictEqual(["start:fallback", "stop:fallback", "start:content"])

  act(() => {
    promise.write(second.promise)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(content).not.toBeInTheDocument()
  expect(element.read(monitor)).toBe(content)
  expect(log).toStrictEqual(["start:fallback", "stop:fallback", "start:content", "start:fallback"])

  unmount()

  expect(container).toBeEmptyDOMElement()
  expect(element.read(monitor)).toBeNull()
  expect(log).toStrictEqual([
    "start:fallback",
    "stop:fallback",
    "start:content",
    "start:fallback",
    "stop:fallback",
    "stop:content",
  ])
})
