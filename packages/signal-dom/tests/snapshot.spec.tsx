import { type HostSnapshot, mount, snapshot } from "@owanturist/signal-dom"

describe("synchronous-writes", () => {
  it("copies host props and children while preserving nested application values", () => {
    const settings = { color: "red" }
    const node = (
      <p title="original" style={settings}>
        ready
      </p>
    )
    const root = mount(node)

    const first = snapshot(root) as HostSnapshot

    expect(first).toStrictEqual({
      tag: "p",
      props: { title: "original", style: settings },
      children: ["ready"],
    })
    expect(first.props).not.toBe(node.props)
    expect(first.props.style).toBe(settings)

    Reflect.set(first.props, "title", "changed")
    Reflect.set(first.children, "0", "changed")

    expect(snapshot(root)).toStrictEqual({
      tag: "p",
      props: { title: "original", style: settings },
      children: ["ready"],
    })
    root.unmount()
  })
})
