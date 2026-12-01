import { type Child, mount } from "@owanturist/signal-dom"

import { text } from "../../helpers"

it("accepts typed props or no props", () => {
  const Empty = () => <span>empty</span>

  const Sum = ({ left, right, label }: { left: number; right: number; label?: string }) => (
    <span>
      {" "}
      {label ?? "sum"}:{left + right}
    </span>
  )

  const Card = ({ title, children }: { title: string; children: ReadonlyArray<Child> }) => (
    <div>
      <span>{title}</span>
      {children}
    </div>
  )

  const root = mount(
    <Card title="title ">
      <Empty />
      <Sum left={1} right={2} />
      <Sum left={3} right={4} label="total" />
    </Card>,
  )

  expect(text(root)).toBe("title empty sum:3 total:7")

  expectTypeOf(Empty).parameters.toEqualTypeOf<[]>()
  expectTypeOf(Sum).parameters.toEqualTypeOf<[{ left: number; right: number; label?: string }]>()
  expectTypeOf(Card).parameters.toEqualTypeOf<[{ title: string; children: ReadonlyArray<Child> }]>()
})
