import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { type Deferred, deferred, render } from "../../../helpers"

it.each([
  {
    status: "fulfilled",
    fields: { value: "ready" },
    settle: (def: Deferred<string>) => def.resolve("ready"),
    expected: "ready",
  },
  {
    status: "rejected",
    fields: { reason: "request failed" },
    settle: (def: Deferred<string>) => def.reject("request failed"),
    expected: "failed",
  },
])(
  "honors $status fields before settlement callbacks run",
  async ({ status, fields, settle, expected }) => {
    const log: Array<string> = []

    const value = deferred<string>()
    const tick = Signal(0)
    const promise = Object.assign(value.promise, { status: "pending" })

    const Content = () => {
      use(tick)
      log.push(promise.status)

      return <p>{use(promise)}</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["pending"])

    act(() => {
      Object.assign(promise, { status, ...fields })
      settle(value)
      tick.write(1) // Force a retry before promise settlement callbacks run, using the assigned fields.
    })

    expect(screen.getByText(expected)).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["pending", status])

    await act(async () => {
      await promise.catch(() => undefined)
    })

    expect(log).toStrictEqual(["pending", status])
  },
)
