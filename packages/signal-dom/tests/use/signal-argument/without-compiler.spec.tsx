import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { transformHooks } from "../../../compiler/transform"
import { readSignal } from "../../fixtures/uncompiled"
import { render } from "../../helpers"

it("tracks reads without generated identities", () => {
  const log: Array<string> = []

  const source = Signal(0)

  const Content = () => {
    const value = readSignal(source)
    log.push(`render:${value}`)

    return <p>{value}</p>
  }

  const { act } = render(<Content />)

  expect(screen.getByText("0")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0"])

  act(() => {
    source.write(1)
  })

  expect(screen.getByText("1")).toBeInTheDocument()
  expect(log).toStrictEqual(["render:0", "render:1"])
})

it.each([
  { mode: "development", production: false },
  { mode: "production", production: true },
])("leaves ordinary use calls untouched in $mode", ({ production }) => {
  const source = `import { use } from "@owanturist/signal-dom"
export const readSignal = (source) => use(source)`

  expect(transformHooks(source, { filename: "/app/readers.ts", production })).toBeNull()
})
