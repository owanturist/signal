import { Signal } from "@owanturist/signal"
import { act, mount, use, useEffect } from "@owanturist/signal-dom"

it("starts and cleans up each active branch independently", () => {
  const log: Array<string> = []

  const active = Signal(true)

  function useLog(label: string) {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])
  }

  const App = () => {
    useLog("a")

    if (use(active)) {
      useLog("b")
    }

    return null
  }

  const root = mount(<App />)

  expect(log).toStrictEqual(["start:a", "start:b"])

  act(root, () => {
    active.write(false)
  })

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b"])

  act(root, () => {
    active.write(true)
  })

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b", "start:b"])

  root.unmount()

  expect(log).toStrictEqual(["start:a", "start:b", "stop:b", "start:b", "stop:a", "stop:b"])
})
