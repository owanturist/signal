import { Signal } from "@owanturist/signal"
import { SuspenseBoundary, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("cleans committed sibling effects and refs", ({ monitor }) => {
  const log: Array<string> = []

  const firstRef = Signal<Element | null>(null)
  const secondRef = Signal<Element | null>(null)

  const Content = ({ label, element }: { label: string; element: typeof firstRef }) => {
    useEffect(() => {
      log.push(`start:${label}`)

      return () => {
        log.push(`stop:${label}`)
      }
    }, [label])

    return <p ref={element}>{label}</p>
  }

  const { unmount } = render(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content label="first" element={firstRef} />
      <Content label="second" element={secondRef} />
    </SuspenseBoundary>,
  )

  expect(firstRef.read(monitor)).toBe(screen.getByText("first"))
  expect(secondRef.read(monitor)).toBe(screen.getByText("second"))
  expect(log).toStrictEqual(["start:first", "start:second"])

  unmount()

  expect(firstRef.read(monitor)).toBeNull()
  expect(secondRef.read(monitor)).toBeNull()
  expect(log).toStrictEqual(["start:first", "start:second", "stop:first", "stop:second"])
})
