import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../../../helpers"

it("cleans up retained content and its fallback in order while suspended", () => {
  const log: Array<string> = []

  const first = Object.assign(Promise.resolve("ready"), {
    status: "fulfilled",
    value: "ready",
  })
  const second = deferred<string>()
  const promise = Signal<Promise<string>>(first)

  const Content = () => {
    const value = use(use(promise))

    useEffect(() => {
      log.push("start:content")

      return () => {
        log.push("stop:content")
      }
    }, [])

    return <p>{value}</p>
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

  const content = screen.getByText("ready")

  expect(log).toStrictEqual(["start:content"])

  act(() => {
    promise.write(second.promise)
  })

  expect(screen.getByText("loading")).toBeInTheDocument()
  expect(content).not.toBeInTheDocument()
  expect(log).toStrictEqual(["start:content", "start:fallback"])

  unmount()

  expect(container).toBeEmptyDOMElement()
  expect(log).toStrictEqual(["start:content", "start:fallback", "stop:fallback", "stop:content"])
})
