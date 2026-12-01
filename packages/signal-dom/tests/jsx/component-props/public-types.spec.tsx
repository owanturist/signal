// @vitest-environment node

import { mount, snapshot } from "@owanturist/signal-dom"

it("checks component props while allowing primitive and array component outputs", () => {
  const Numeric = ({ value }: { value: number }) => value

  const Pair = () => [<Numeric value={1} />, <Numeric value={2} />]

  const root = mount(<Pair />)

  expect(snapshot(root)).toStrictEqual(["1", "2"])

  // @ts-expect-error component props remain checked
  const wrong = <Numeric value="one" />
  // @ts-expect-error required component props cannot be omitted
  const missing = <Numeric />

  expect(wrong.kind).toBe("component")
  expect(missing.kind).toBe("component")

  root.unmount()
})
