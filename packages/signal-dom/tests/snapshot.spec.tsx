import { type NativeElementSnapshot, type Snapshot, mount, snapshot } from "@owanturist/signal-dom"

describe("synchronous-writes", () => {
  it("copies element props and children while preserving nested application values", () => {
    const settings = { color: "red" }
    const node = (
      <p title="original" style={settings}>
        ready
      </p>
    )
    const root = mount(node)

    const first = snapshot(root) as NativeElementSnapshot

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

describe("public-types", () => {
  it("represents text, element records, and nested readonly arrays", () => {
    expectTypeOf<string>().toExtend<Snapshot>()
    expectTypeOf<NativeElementSnapshot>().toExtend<Snapshot>()
    expectTypeOf<ReadonlyArray<Snapshot>>().toExtend<Snapshot>()
    expectTypeOf<HTMLElement>().not.toExtend<Snapshot>()
    expectTypeOf<Extract<number | boolean | null | undefined, Snapshot>>().toEqualTypeOf<never>()
    expectTypeOf(snapshot).returns.toEqualTypeOf<Snapshot | null>()
  })

  it("keeps element record containers readonly without exposing nested application types", () => {
    expectTypeOf<NativeElementSnapshot>().toEqualTypeOf<{
      readonly tag: string
      readonly props: Readonly<Record<string, unknown>>
      readonly children: ReadonlyArray<Snapshot>
    }>()
    expectTypeOf<NativeElementSnapshot["props"]["title"]>().toEqualTypeOf<unknown>()
    expectTypeOf<NativeElementSnapshot["children"]>().not.toExtend<Array<Snapshot>>()
  })
})
