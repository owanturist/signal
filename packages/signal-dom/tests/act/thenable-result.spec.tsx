import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { deferred, render } from "../helpers"

describe("callback-result", () => {
  it("returns a promise that waits for a custom thenable", async () => {
    const gate = deferred<void>()

    const { act } = render(<p>ready</p>)

    expect(screen.getByText("ready")).toBeInTheDocument()

    // biome-ignore lint/suspicious/noThenProperty: deliberately tests PromiseLike assimilation
    const result = act(() => ({ then: gate.promise.then.bind(gate.promise) }))

    expectTypeOf(result).toEqualTypeOf<Promise<void>>()

    gate.resolve()
    await expect(result).resolves.toBeUndefined()
  })
})

describe("while-pending", () => {
  it("settles writes performed when the thenable fulfills", async () => {
    const gate = deferred<void>()
    const count = Signal(0)

    const App = () => <p>{use(count)}</p>

    const { act } = render(<App />)

    expect(screen.getByText("0")).toBeInTheDocument()

    const work = gate.promise.then(() => {
      count.write(1)
    })
    // biome-ignore lint/suspicious/noThenProperty: deliberately tests PromiseLike assimilation
    const result = act(() => ({ then: work.then.bind(work) }))

    expect(screen.getByText("0")).toBeInTheDocument()

    gate.resolve()
    await result

    expect(screen.getByText("1")).toBeInTheDocument()
  })
})

describe("callback-failure", () => {
  it("propagates the thenable's exact rejection and permits later actions", async () => {
    const gate = deferred<void>()
    const failure = new Error("failed")

    const { act } = render(<p>ready</p>)

    expect(screen.getByText("ready")).toBeInTheDocument()

    // biome-ignore lint/suspicious/noThenProperty: deliberately tests PromiseLike assimilation
    const result = act(() => ({ then: gate.promise.then.bind(gate.promise) }))
    const rejected = expect(result).rejects.toBe(failure)

    gate.reject(failure)
    await rejected

    expect(() => act(() => undefined)).not.toThrow()
  })
})
