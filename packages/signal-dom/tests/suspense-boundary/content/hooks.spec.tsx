import { Signal } from "@owanturist/signal"
import { ErrorBoundary, SuspenseBoundary, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render } from "../../helpers"

describe("initial", () => {
  it("discards uncommitted hook values and never starts speculative effects", async () => {
    const log: Array<string> = []

    const value = deferred<string>()

    const Content = () => {
      useRef(() => {
        log.push("init")

        return {}
      })
      useEffect(() => {
        log.push("start")
      }, [])

      return <p>{use(value.promise)}</p>
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["init"])

    await act(async () => {
      value.resolve("ready")
      await value.promise
    })

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "init", "start"])
  })
})

describe("update", () => {
  it("retains hook values and uses committed effect closures while suspended", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()
    const first = Promise.resolve("first")
    Object.assign(first, {
      status: "fulfilled",
      value: "first",
    })
    const second = deferred<string>()
    const promise = Signal(first)
    const label = Signal("first")
    const effectTick = Signal(0)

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
        <button type="button" onClick={() => count.write((value) => value + 1)}>
          {value}:{use(count)}
        </button>
      )
    }

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Content />
      </SuspenseBoundary>,
    )

    const button = screen.getByRole("button", { name: "first:0" })

    expect(log).toStrictEqual(["init", "effect:first:0", "start"])

    await user.click(button)

    expect(screen.getByRole("button", { name: "first:1" })).toBeInTheDocument()

    await act(() => {
      promise.write(second.promise)
      label.write("second")
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["init", "effect:first:0", "start"])

    await act(() => {
      effectTick.write(1)
    })

    expect(log).toStrictEqual(["init", "effect:first:0", "start", "effect:first:1"])

    await act(async () => {
      second.resolve("second")
      await second.promise
    })

    expect(screen.getByRole("button", { name: "second:1" })).toBeInTheDocument()
    expect(log).toStrictEqual([
      "init",
      "effect:first:0",
      "start",
      "effect:first:1",
      "effect:second:1",
    ])
  })

  it("applies conditional hook cleanup only when a retry commits", async () => {
    const log: Array<string> = []

    const first = Promise.resolve("first")
    Object.assign(first, {
      status: "fulfilled",
      value: "first",
    })
    const second = deferred<string>()
    const promise = Signal(first)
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

    expect(screen.getByText("first")).toBeInTheDocument()
    expect(log).toStrictEqual(["start"])

    await act(() => {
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
})

describe("unmount", () => {
  it("cleans up retained content and its fallback in order while suspended", async () => {
    const log: Array<string> = []

    const first = Promise.resolve("ready")
    Object.assign(first, {
      status: "fulfilled",
      value: "ready",
    })
    const second = deferred<string>()
    const promise = Signal(first)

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

    await act(() => {
      promise.write(second.promise)
    })

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(content).not.toBeInTheDocument()
    expect(log).toStrictEqual(["start:content", "start:fallback"])

    unmount()

    expect(container).toBeEmptyDOMElement()
    expect(log).toStrictEqual(["start:content", "start:fallback", "stop:fallback", "stop:content"])
  })
})

describe("errors", () => {
  it("routes a retained hidden effect failure to the enclosing error boundary", async () => {
    const log: Array<string> = []

    const pending = deferred<string>()
    const ready = Promise.resolve("ready")
    Object.assign(ready, { status: "fulfilled", value: "ready" })
    const promise = Signal(ready)
    const broken = Signal(false)

    const Content = () => {
      useEffect(() => {
        const failed = use(broken)
        log.push(`effect:${failed}`)
        if (failed) {
          throw new Error("hidden effect failed")
        }
        return () => {
          log.push("cleanup")
        }
      }, [])
      return <p>{use(use(promise))}</p>
    }

    const { act } = render(
      <ErrorBoundary fallback={<p>failed</p>}>
        <SuspenseBoundary fallback={<p>loading</p>}>
          <Content />
        </SuspenseBoundary>
      </ErrorBoundary>,
    )

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:false"])

    await act(() => promise.write(pending.promise))

    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:false"])

    await act(() => broken.write(true))

    expect(screen.getByText("failed")).toBeInTheDocument()
    expect(log).toStrictEqual(["effect:false", "cleanup", "effect:true"])
  })
})
