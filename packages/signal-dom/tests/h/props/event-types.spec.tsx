import { Signal } from "@owanturist/signal"
import {
  type DOMAttributes,
  type DOMEvent,
  type EventHandler,
  type HTMLAttributes,
  type NativeElementAttributes,
  type Node,
  type SVGAttributes,
  h,
} from "@owanturist/signal-dom"

describe("public-types", () => {
  it("preserves standalone handler parameters, receivers, and capture variants", () => {
    expectTypeOf<DOMEvent<HTMLInputElement>["currentTarget"]>().toExtend<HTMLInputElement>()
    expectTypeOf<DOMEvent<HTMLInputElement>["target"]>().toEqualTypeOf<EventTarget | null>()
    expectTypeOf<DOMEvent<HTMLInputElement>>().toExtend<Event>()
    expectTypeOf<EventHandler<HTMLInputElement>>().thisParameter.toEqualTypeOf<HTMLInputElement>()
    expectTypeOf<EventHandler<HTMLInputElement>>()
      .parameter(0)
      .toEqualTypeOf<DOMEvent<HTMLInputElement>>()
    expectTypeOf<EventHandler<HTMLInputElement>>().returns.toEqualTypeOf<void>()
    expectTypeOf<DOMAttributes<globalThis.Element>["onClick"]>().toEqualTypeOf<
      EventHandler<globalThis.Element, PointerEvent> | undefined
    >()
    expectTypeOf<DOMAttributes<HTMLButtonElement>["onClick"]>().toEqualTypeOf<
      EventHandler<HTMLButtonElement, PointerEvent> | undefined
    >()
    expectTypeOf<DOMAttributes<HTMLButtonElement>["onClickCapture"]>().toEqualTypeOf<
      DOMAttributes<HTMLButtonElement>["onClick"]
    >()
    expectTypeOf<NativeElementAttributes<HTMLInputElement>["onKeyDown"]>().toEqualTypeOf<
      EventHandler<HTMLInputElement, KeyboardEvent> | undefined
    >()
    expectTypeOf<HTMLAttributes<HTMLButtonElement>["onClick"]>().toEqualTypeOf<
      DOMAttributes<HTMLButtonElement>["onClick"]
    >()
    expectTypeOf<SVGAttributes<SVGCircleElement>["onClick"]>().toEqualTypeOf<
      EventHandler<SVGCircleElement, PointerEvent> | undefined
    >()
  })

  it("infers native events and element-specific currentTarget and this", () => {
    const input = (
      <input
        onInput={function (event) {
          expectTypeOf(this).toEqualTypeOf<HTMLInputElement>()
          expectTypeOf(event.currentTarget).toExtend<HTMLInputElement>()
          expectTypeOf(event.target).toEqualTypeOf<EventTarget | null>()
          expectTypeOf(event).toExtend<Event>()
        }}
        onKeyDown={(event) => {
          expectTypeOf(event).toExtend<KeyboardEvent>()
          expectTypeOf(event.currentTarget).toExtend<HTMLInputElement>()
        }}
      />
    )
    const button = h("button", {
      onClick(event) {
        expectTypeOf(this).toEqualTypeOf<HTMLButtonElement>()
        expectTypeOf(event).toExtend<MouseEvent>()
        expectTypeOf(event.currentTarget).toExtend<HTMLButtonElement>()
      },
      onClickCapture(event) {
        expectTypeOf(event).toExtend<MouseEvent>()
      },
      onDoubleClick(event) {
        expectTypeOf(event).toExtend<MouseEvent>()
      },
      onGotPointerCaptureCapture(event) {
        expectTypeOf(event).toExtend<PointerEvent>()
      },
    })
    const svg = h("svg", {
      onLoad(event) {
        expectTypeOf(event.currentTarget).toExtend<SVGSVGElement>()
      },
    })

    expectTypeOf([input, button, svg]).toExtend<Node>()
  })

  it("rejects incompatible handlers and signal bindings", () => {
    expectTypeOf<EventHandler<HTMLInputElement, KeyboardEvent>>()
      .parameter(0)
      .toEqualTypeOf<DOMEvent<HTMLInputElement, KeyboardEvent>>()

    const wrongEvent = (
      <button
        type="button"
        // @ts-expect-error handlers receive the corresponding native event
        onClick={(_event: KeyboardEvent) => undefined}
      />
    )
    const wrongElement = (
      <button
        type="button"
        // @ts-expect-error handlers retain their currentTarget element type
        onClick={(_event: DOMEvent<HTMLInputElement>) => undefined}
      />
    )
    const binding = (
      <button
        type="button"
        // @ts-expect-error listeners cannot be property bindings
        onClick={Signal(() => () => undefined)}
      />
    )
    const empty = (
      <button
        type="button"
        // @ts-expect-error optional listeners accept undefined, not null
        onClick={null}
      />
    )
    h(
      // @ts-expect-error invalid listener values are rejected
      "button",
      {
        onClick: "click",
      },
    )

    expectTypeOf([wrongEvent, wrongElement, binding, empty]).toExtend<Node>()
  })
})
