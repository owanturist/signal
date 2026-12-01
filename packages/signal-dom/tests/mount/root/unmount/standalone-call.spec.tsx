// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { act, mount, snapshot, use, useEffect } from "@owanturist/signal-dom"

import { text } from "../../../helpers"

it("disposes a headless root once and ignores later writes and queued work", async () => {
  const log: Array<string> = []

  const source = Signal(0)

  const Content = () => {
    const value = use(source)
    log.push(`render:${value}`)
    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <p>{value}</p>
  }

  const root = mount(<Content />)

  expect(text(root)).toBe("0")
  expect(log).toStrictEqual(["render:0", "start"])

  source.write(1)
  root.unmount()

  expect(snapshot(root)).toBeNull()
  expect(log).toStrictEqual(["render:0", "start", "stop"])

  root.unmount()
  act(root, () => {
    source.write(2)
  })
  await Promise.resolve()

  expect(snapshot(root)).toBeNull()
  expect(log).toStrictEqual(["render:0", "start", "stop"])
})
