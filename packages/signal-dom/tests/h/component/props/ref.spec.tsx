// @vitest-environment node

import { mount, snapshot } from "@owanturist/signal-dom"

describe("attach", () => {
  it("passes ref to custom components as an ordinary prop", () => {
    const log: Array<number> = []

    const Content = ({ ref }: { ref: number }) => {
      log.push(ref)

      return <p>{ref}</p>
    }

    const root = mount(<Content ref={42} />)

    expect(snapshot(root)).toStrictEqual({ tag: "p", props: {}, children: ["42"] })
    expect(log).toStrictEqual([42])

    root.unmount()
  })
})
