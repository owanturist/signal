import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("initializes afresh after switching away and back", () => {
  const log: Array<string> = []

  const isEffect = Signal(false)
  const input = Signal("first")

  const App = () => {
    if (use(isEffect)) {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return <div>effect</div>
    }

    const current = use(input)
    const value = useRef(() => {
      log.push(`init:${current}`)

      return current
    })

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  act(root, () => {
    input.write("second")
  })

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["init:first"])

  act(root, () => {
    isEffect.write(true)
  })

  expect(text(root)).toBe("effect")
  expect(log).toStrictEqual(["init:first", "start"])

  act(root, () => {
    input.write("third")
  })

  expect(text(root)).toBe("effect")
  expect(log).toStrictEqual(["init:first", "start"])

  act(root, () => {
    isEffect.write(false)
  })

  expect(text(root)).toBe("third")
  expect(log).toStrictEqual(["init:first", "start", "init:third", "stop"])

  root.unmount()
})
