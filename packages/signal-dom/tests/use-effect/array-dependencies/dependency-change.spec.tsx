// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("re-runs after rendering and cleans up the previous dependency value first", () => {
  const log: Array<string> = []

  const count = Signal(0)

  const App = () => {
    const value = use(count)

    log.push(`render:${value}`)
    useEffect(() => {
      log.push(`effect:${value}`)

      return () => {
        log.push(`cleanup:${value}`)
      }
    }, [value])

    return <div />
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["render:0", "effect:0"])

  act(root, () => {
    count.write(1)
  })

  expect(log).toStrictEqual(["render:0", "effect:0", "render:1", "cleanup:0", "effect:1"])
})

it("reruns when the array grows despite equal existing entries", () => {
  const log: Array<string> = []

  const dependencies = Signal<ReadonlyArray<number>>([])

  const App = () => {
    const current = use(dependencies)

    useEffect(
      () => {
        const sum = current.reduce((total, value) => total + value, 0)

        log.push(`start:${sum}`)

        return () => {
          log.push(`stop:${sum}`)
        }
      },
      // biome-ignore lint/correctness/useExhaustiveDependencies: deliberately tests a dependency array whose length changes
      current,
    )

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:0"])

  act(root, () => {
    dependencies.write([1])
  })
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1"])

  act(root, () => {
    dependencies.write([1, 2])
  })
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

  act(root, () => {
    dependencies.write([1, 2])
  })
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3"])

  root.unmount()
  expect(log).toStrictEqual(["start:0", "stop:0", "start:1", "stop:1", "start:3", "stop:3"])
})

it("reruns when the array shrinks despite equal remaining entries", () => {
  const log: Array<string> = []

  const dependencies = Signal<ReadonlyArray<number>>([1, 2])

  const App = () => {
    const current = use(dependencies)

    useEffect(
      () => {
        const sum = current.reduce((total, value) => total + value, 0)

        log.push(`start:${sum}`)

        return () => {
          log.push(`stop:${sum}`)
        }
      },
      // biome-ignore lint/correctness/useExhaustiveDependencies: deliberately tests a dependency array whose length changes
      current,
    )

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:3"])

  act(root, () => {
    dependencies.write([1])
  })
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1"])

  act(root, () => {
    dependencies.write([])
  })
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

  act(root, () => {
    dependencies.write([])
  })
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0"])

  root.unmount()
  expect(log).toStrictEqual(["start:3", "stop:3", "start:1", "stop:1", "start:0", "stop:0"])
})

it("uses the latest closure when a dependency changes", () => {
  const log: Array<string> = []

  const label = Signal("a")
  const source = Signal(0)
  const tick = Signal(0)

  const App = () => {
    use(tick)

    const current = use(label)
    const value = use(source)

    useEffect(() => {
      log.push(`${current}:${value}`)
    }, [current, value])

    return <div>{current}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("a")
  expect(log).toStrictEqual(["a:0"])

  // an unrelated render leaves the dependencies unchanged
  act(root, () => {
    tick.write(1)
  })
  expect(text(root)).toBe("a")
  expect(log).toStrictEqual(["a:0"])

  // the changed dependency runs the latest render's closure
  act(root, () => {
    label.write("b")
    source.write(1)
  })
  expect(log).toStrictEqual(["a:0", "b:1"])
})
