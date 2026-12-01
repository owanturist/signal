import { Signal } from "@owanturist/signal"
import { act, mount, use, useRef } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("retains preceding values and reinitializes skipped values on reactivation", () => {
  const log: Array<string> = []

  const active = Signal(false)
  const input = Signal("first")
  const tick = Signal(0)

  const App = () => {
    use(tick)

    const retained = useRef(() => {
      log.push("retained")

      return use(input)
    })

    if (!use(active)) {
      return <div>{retained}</div>
    }

    const conditional = useRef(() => {
      log.push("conditional")

      return use(input)
    })

    return (
      <div>
        {retained}:{conditional}
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["retained"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("first:first")
  expect(log).toStrictEqual(["retained", "conditional"])

  act(root, () => {
    input.write("second")
    tick.write(1)
  })

  expect(text(root)).toBe("first:first")
  expect(log).toStrictEqual(["retained", "conditional"])

  act(root, () => {
    active.write(false)
  })

  expect(text(root)).toBe("first")
  expect(log).toStrictEqual(["retained", "conditional"])

  act(root, () => {
    active.write(true)
  })

  expect(text(root)).toBe("first:second")
  expect(log).toStrictEqual(["retained", "conditional", "conditional"])

  root.unmount()
})
