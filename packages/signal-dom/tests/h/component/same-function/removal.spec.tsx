import { Signal } from "@owanturist/signal"
import { type Child, act, mount, use, useEffect, useRef } from "@owanturist/signal-dom"

import { text } from "../../../helpers"

it("skips hidden children, cleans up removed children, and initializes them on reveal", () => {
  const log: Array<string> = []

  const isOpen = Signal(false)
  const tick = Signal(0)

  const Content = () => {
    log.push("render")

    const label = useRef(() => {
      log.push("init")

      return "child"
    })

    useEffect(() => {
      log.push("start")

      return () => {
        log.push("stop")
      }
    }, [])

    return <span>{label}</span>
  }

  const Conditional = ({ open, children }: { open: boolean; children: Child }) =>
    open ? <div>{children}</div> : null

  const App = () => {
    use(tick)

    return (
      <Conditional open={use(isOpen)}>
        <Content />
      </Conditional>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  // creating child nodes again while hidden still does not render or initialize them
  act(root, () => {
    tick.write(1)
  })
  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  act(root, () => {
    isOpen.write(true)
  })
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start"])

  act(root, () => {
    isOpen.write(false)
  })
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop"])

  act(root, () => {
    isOpen.write(true)
  })
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start"])

  root.unmount()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start", "stop"])
})
