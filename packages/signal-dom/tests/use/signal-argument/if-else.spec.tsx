// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("tracks only the signals of the branch it rendered", () => {
  const isFirst = Signal(true)
  const first = Signal("first")
  const second = Signal("second")
  const onRender = vi.fn()

  const App = () => {
    onRender()

    return <div>{use(isFirst) ? use(first) : use(second)}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    second.write("SECOND")
  })
  expect(onRender).toHaveBeenCalledOnce()

  act(root, () => {
    isFirst.write(false)
  })
  expect(text(root)).toBe("SECOND")
  expect(onRender).toHaveBeenCalledTimes(2)

  // the first branch is no longer rendered, so its signal no longer matters
  act(root, () => {
    first.write("FIRST")
  })
  expect(onRender).toHaveBeenCalledTimes(2)

  act(root, () => {
    second.write("again")
  })
  expect(text(root)).toBe("again")
  expect(onRender).toHaveBeenCalledTimes(3)
})
