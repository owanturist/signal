// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("passes no arguments on initial and signal-driven runs", () => {
  const log: Array<Array<unknown>> = []

  const source = Signal(0)

  const App = () => {
    useEffect((...args: Array<unknown>) => {
      log.push(args)
      use(source)
    }, [])

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual([[]])

  act(root, () => {
    source.write(1)
  })

  expect(log).toStrictEqual([[], []])

  root.unmount()
})

it("runs after the render commits, children before parents", () => {
  const log: Array<string> = []

  const Child = () => {
    log.push("child render")
    useEffect(() => {
      log.push("child effect")
    }, [])

    return <div />
  }

  const Parent = () => {
    log.push("parent render")
    useEffect(() => {
      log.push("parent effect")
    }, [])

    return (
      <div>
        <Child />
      </div>
    )
  }

  mount(<Parent />)

  expect(log).toStrictEqual(["parent render", "child render", "child effect", "parent effect"])
})
