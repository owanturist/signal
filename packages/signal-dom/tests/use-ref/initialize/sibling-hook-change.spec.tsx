import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("retains its value when a sibling effect is removed and reintroduced", () => {
  const log: Array<string> = []

  const hasEffect = Signal(true)

  const App = () => {
    const value = useRef(() => {
      log.push("initialize")

      return "retained"
    })

    if (use(hasEffect)) {
      useEffect(() => undefined, [])
    }

    return <div>{value}</div>
  }

  const root = mount(<App />)

  expect(text(root)).toBe("retained")
  expect(log).toStrictEqual(["initialize"])

  act(root, () => {
    hasEffect.write(false)
  })

  expect(text(root)).toBe("retained")
  expect(log).toStrictEqual(["initialize"])

  act(root, () => {
    hasEffect.write(true)
  })

  expect(text(root)).toBe("retained")
  expect(log).toStrictEqual(["initialize"])

  root.unmount()
})
