import { Signal } from "@owanturist/signal"
import {
  type Bindable,
  type ElementProps,
  type NativeElementAttributes,
  type Node,
  h,
} from "@owanturist/signal-dom"

declare module "@owanturist/signal-dom" {
  interface IntrinsicElements {
    "typed-control": NativeElementAttributes<HTMLInputElement> & {
      readonly value: Bindable<string>
      readonly enabled?: Bindable<boolean | undefined>
    }
  }
}

describe("public-types", () => {
  it("shares augmented intrinsic props between JSX, h, and prop extraction", () => {
    const control = (
      <typed-control
        value={Signal("text")}
        enabled={Signal(true)}
        ref={(element) => {
          expectTypeOf(element).toEqualTypeOf<HTMLInputElement | null>()
        }}
        onInput={(event) => {
          expectTypeOf(event.currentTarget).toExtend<HTMLInputElement>()
        }}
      />
    )

    expectTypeOf(control).toExtend<Node>()
    expectTypeOf(h("typed-control", { value: "text" })).toExtend<Node>()
    expectTypeOf<ElementProps<"typed-control">["value"]>().toEqualTypeOf<Bindable<string>>()

    const unknown = (
      // @ts-expect-error unregistered custom tags must be declared
      <unregistered-control />
    )
    const missing = (
      // @ts-expect-error custom props retain required fields
      <typed-control />
    )
    const wrong = (
      <typed-control
        // @ts-expect-error custom prop signals retain their value type
        value={Signal(1)}
      />
    )
    h(
      // @ts-expect-error h shares custom tag validation
      "typed-control",
      {
        value: 1,
      },
    )
    h(
      // @ts-expect-error required custom props cannot be omitted
      "typed-control",
    )
    h(
      // @ts-expect-error required custom props cannot be replaced with null
      "typed-control",
      null,
    )
    h(
      // @ts-expect-error h rejects undeclared tags
      "unregistered-control",
    )

    expectTypeOf([unknown, missing, wrong]).toExtend<Node>()
  })
})
