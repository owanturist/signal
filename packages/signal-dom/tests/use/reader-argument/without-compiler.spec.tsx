import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { readReader } from "../../fixtures/uncompiled"
import { render } from "../../helpers"

it("tracks reads without generated identities", () => {
  const log: Array<string> = []

  const source = Signal(0)

  const Content = () => {
    const value = readReader((current) => source.read(current))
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
