import { Signal } from "@owanturist/signal"
import { mount, use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("cleans up partial mounts when a later sibling fails to render", async ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const ref = Signal<HTMLDivElement | null>(null)
  const count = Signal(0)

  const First = () => {
    log.push("render")
    useEffect(() => {
      log.push("effect")
    }, [])

    return <div ref={ref}>{use(count)}</div>
  }

  const Broken = () => {
    throw new Error("render failed")
  }

  expect(() =>
    mount(
      <div>
        <First />
        <Broken />
      </div>,
      container,
    ),
  ).toThrow("render failed")
  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["render"])

  count.write(1)
  await Promise.resolve()

  expect(container.childNodes).toHaveLength(0)
  expect(log).toStrictEqual(["render"])

  const { unmount } = render(<div>healthy</div>, { container })

  expect(container.textContent).toBe("healthy")

  unmount()
})

it("cleans up the mounted DOM if an initial effect throws", async ({ monitor }) => {
  const log: Array<string> = []

  const container = document.createElement("main")
  const ref = Signal<HTMLDivElement | null>(null)
  const count = Signal(0)

  const App = () => {
    log.push("render")
    useEffect(() => {
      log.push(`effect:${container.textContent}`)

      throw new Error("effect failed")
    }, [])

    return <div ref={ref}>{use(count)}</div>
  }

  expect(() => mount(<App />, container)).toThrow("effect failed")
  expect(container.childNodes).toHaveLength(0)
  expect(ref.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["render", "effect:0"])

  count.write(1)
  await Promise.resolve()

  expect(log).toStrictEqual(["render", "effect:0"])
})
