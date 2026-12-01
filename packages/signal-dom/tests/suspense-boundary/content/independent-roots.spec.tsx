import { SuspenseBoundary, use, useEffect } from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"

import { deferred, render } from "../../helpers"

it("shares a promise across roots without coupling their lifecycles", async () => {
  const log: Array<string> = []

  const value = deferred<string>()

  const Content = ({ label }: { label: string }) => {
    const resolved = use(value.promise)

    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p>{resolved}</p>
  }

  const first = render(
    <SuspenseBoundary fallback={<p>first loading</p>}>
      <Content label="first" />
    </SuspenseBoundary>,
  )

  const second = render(
    <SuspenseBoundary fallback={<p>second loading</p>}>
      <Content label="second" />
    </SuspenseBoundary>,
  )

  expect(screen.getByText("first loading")).toBeInTheDocument()
  expect(screen.getByText("second loading")).toBeInTheDocument()
  expect(log).toStrictEqual([])

  first.unmount()

  await second.act(async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(first.container).toBeEmptyDOMElement()
  expect(within(second.container).getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["start:second"])

  second.unmount()

  expect(log).toStrictEqual(["start:second", "stop:second"])
})
