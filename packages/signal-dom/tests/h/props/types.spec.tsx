import { type ReadableSignal, Signal } from "@owanturist/signal"
import {
  type Bindable,
  type ElementProps,
  type HTMLAttributes,
  type IntrinsicElements,
  type NativeElementAttributes,
  type Node,
  type Ref,
  type SVGAttributes,
  button,
  div,
  h,
} from "@owanturist/signal-dom"

describe("public-types", () => {
  it("accepts plain values or matching readable signals as bindable values", () => {
    expectTypeOf<string>().toExtend<Bindable<string>>()
    expectTypeOf<ReadableSignal<string>>().toExtend<Bindable<string>>()
    expectTypeOf<ReadableSignal<string | undefined>>().toExtend<Bindable<string | undefined>>()
    expectTypeOf<number>().not.toExtend<Bindable<string>>()
    expectTypeOf<ReadableSignal<number>>().not.toExtend<Bindable<string>>()
    expectTypeOf<null>().not.toExtend<Bindable<string | undefined>>()
  })

  it("preserves default and specialized DOM element types in standalone attributes", () => {
    expectTypeOf<NativeElementAttributes["ref"]>().toEqualTypeOf<
      Ref<globalThis.Element> | undefined
    >()
    expectTypeOf<NativeElementAttributes<HTMLInputElement>["ref"]>().toEqualTypeOf<
      Ref<HTMLInputElement> | undefined
    >()
    expectTypeOf<HTMLAttributes["ref"]>().toEqualTypeOf<Ref<HTMLElement> | undefined>()
    expectTypeOf<HTMLAttributes<HTMLInputElement>["value"]>().toEqualTypeOf<
      Bindable<number | string | undefined>
    >()
    expectTypeOf<"value">().not.toExtend<keyof HTMLAttributes<HTMLDivElement>>()
    expectTypeOf<SVGAttributes["ref"]>().toEqualTypeOf<Ref<SVGElement> | undefined>()
    expectTypeOf<SVGAttributes<SVGCircleElement>["ref"]>().toEqualTypeOf<
      Ref<SVGCircleElement> | undefined
    >()
    expectTypeOf<ReadableSignal<number>>().toExtend<SVGAttributes<SVGCircleElement>["cx"]>()
    expectTypeOf<ReadableSignal<boolean>>().not.toExtend<SVGAttributes<SVGCircleElement>["cx"]>()
    expectTypeOf<IntrinsicElements["input"]>().toEqualTypeOf<HTMLAttributes<HTMLInputElement>>()
    expectTypeOf<IntrinsicElements["circle"]>().toEqualTypeOf<SVGAttributes<SVGCircleElement>>()
  })

  it("checks element-specific scalar values and matching signal bindings", () => {
    expectTypeOf<ElementProps<"button">["disabled"]>().toEqualTypeOf<
      Bindable<boolean | undefined>
    >()
    expectTypeOf(<input value={Signal("text")} checked={Signal(true)} />).toExtend<Node>()
    expectTypeOf(
      <input value={12} min={0} max="100" step={1} list="suggestions" />,
    ).toExtend<Node>()
    expectTypeOf(
      <input autoComplete="email" formEncType="multipart/form-data" form="profile" />,
    ).toExtend<Node>()
    expectTypeOf(<meta charSet="utf-8" />).toExtend<Node>()
    expectTypeOf(h("img", { srcSet: "small.png 1x, large.png 2x" })).toExtend<Node>()
    expectTypeOf(h("iframe", { allowFullScreen: true, srcDoc: "<p>frame</p>" })).toExtend<Node>()
    expectTypeOf(<label for={Signal("name")}>name</label>).toExtend<Node>()
    expectTypeOf(<label htmlFor="name">name</label>).toExtend<Node>()
    expectTypeOf(<button type="button" className={Signal("card")} tabIndex={0} />).toExtend<Node>()
    expectTypeOf(
      <svg viewBox={Signal("0 0 10 10")} className="icon" lang={Signal("en")}>
        <circle cx={5} fill={Signal("red")} />
      </svg>,
    ).toExtend<Node>()

    const binding = (
      <button
        type="button"
        // @ts-expect-error disabled requires a boolean signal
        disabled={Signal("false")}
      />
    )
    const wrongElement = (
      <div
        // @ts-expect-error value is specific to form controls
        value="text"
      />
    )
    const wrongAlias = (
      <div
        // @ts-expect-error attribute aliases are also element-specific
        autoComplete="email"
      />
    )
    const typo = (
      <div
        // @ts-expect-error standard props do not have an open index signature
        clasName="card"
      />
    )
    const htmlClass = (
      <div
        // @ts-expect-error native elements use className, not class
        class="card"
      />
    )
    const svgClass = (
      <svg
        // @ts-expect-error SVG elements also use className
        class="icon"
      />
    )
    const buttonType = h(
      // @ts-expect-error enumerated button types remain checked
      "button",
      {
        type: "text",
      },
    )
    const numeric = (
      <input
        // @ts-expect-error numeric props reject text
        tabIndex="0"
      />
    )
    const method = (
      <button
        type="button"
        // @ts-expect-error native methods are not assignable properties
        focus={() => undefined}
      />
    )
    const readonly = (
      <div
        // @ts-expect-error readonly DOM state cannot be supplied as props
        offsetWidth={10}
      />
    )
    const content = (
      <div
        // @ts-expect-error content belongs in children
        innerHTML="text"
      />
    )
    const ref = (
      <input
        // @ts-expect-error refs reject an unrelated native element type
        ref={Signal<HTMLButtonElement | null>(null)}
      />
    )
    const empty = (
      <input
        // @ts-expect-error optional props accept undefined, not null
        disabled={null}
      />
    )

    expectTypeOf([
      binding,
      wrongElement,
      wrongAlias,
      typo,
      htmlClass,
      svgClass,
      buttonType,
      numeric,
      method,
      readonly,
      content,
      ref,
      empty,
    ]).toExtend<Node>()
  })

  it("exposes only the camelCase spelling of aliased HTML properties", () => {
    expectTypeOf(
      <input autoCapitalize="words" autoComplete="email" spellCheck={true} />,
    ).toExtend<Node>()
    expectTypeOf(h("input", { autoFocus: true })).toExtend<Node>()
    expectTypeOf(<form encType="multipart/form-data" />).toExtend<Node>()
    expectTypeOf(<track srcLang="en" />).toExtend<Node>()

    expectTypeOf<
      Extract<
        keyof ElementProps<"input">,
        "autocapitalize" | "autocomplete" | "autofocus" | "formEnctype" | "spellcheck"
      >
    >().toEqualTypeOf<never>()
    expectTypeOf<
      Extract<keyof ElementProps<"iframe">, "allowFullscreen" | "srcdoc">
    >().toEqualTypeOf<never>()
    expectTypeOf<Extract<keyof ElementProps<"form">, "enctype">>().toEqualTypeOf<never>()
    expectTypeOf<Extract<keyof ElementProps<"meta">, "charset">>().toEqualTypeOf<never>()
    expectTypeOf<Extract<keyof ElementProps<"img">, "srcset">>().toEqualTypeOf<never>()
    expectTypeOf<Extract<keyof ElementProps<"track">, "srclang">>().toEqualTypeOf<never>()

    const frame = (
      // biome-ignore lint/nursery/useIframeSandbox: This unmounted element checks the srcDoc prop spelling.
      <iframe
        title="Frame"
        // @ts-expect-error JSX uses the canonical srcDoc spelling
        srcdoc="<p>frame</p>"
      />
    )
    h(
      // @ts-expect-error h uses the canonical autoComplete spelling
      "input",
      {
        autocomplete: "email",
      },
    )
    button({
      // @ts-expect-error convenience factories use the canonical autoFocus spelling
      autofocus: true,
    })

    expectTypeOf(frame).toExtend<Node>()
  })

  it("applies the same native props to h and convenience factories", () => {
    expectTypeOf(h("button", { disabled: Signal(true), type: "button" })).toExtend<Node>()
    expectTypeOf(button({ disabled: true })).toExtend<Node>()
    expectTypeOf(div({ className: "card", style: { "--accent": "red" } })).toExtend<Node>()

    h(
      // @ts-expect-error h cannot widen the tag to accept invalid props
      "div",
      {
        value: "text",
      },
    )
    h(
      // @ts-expect-error h shares the native className spelling
      "div",
      {
        class: "card",
      },
    )
    div({
      // @ts-expect-error convenience factories also require className
      class: "card",
    })
    h(
      // @ts-expect-error h checks signal value types
      "input",
      {
        checked: Signal("yes"),
      },
    )
    button({
      // @ts-expect-error convenience factories share native prop types
      disabled: "true",
    })
    h(
      // @ts-expect-error ARIA values remain checked in h
      "div",
      {
        "aria-hidden": 1,
      },
    )
    h(
      // @ts-expect-error data values must be scalar, even in signals
      "div",
      {
        "data-value": Signal({ nested: true }),
      },
    )
    div({
      style: {
        // @ts-expect-error optional style declarations do not accept null
        width: null,
      },
    })
  })

  it("checks declared ARIA and data attribute values", () => {
    expectTypeOf(
      <div aria-hidden={Signal(false)} aria-live="polite" data-count={Signal(2)} />,
    ).toExtend<Node>()

    const hidden = (
      // @ts-expect-error declared ARIA attributes reject invalid values
      <div
        // biome-ignore lint/a11y/useValidAriaValues: invalid input verifies the public types
        aria-hidden={1}
      />
    )
    const live = (
      // @ts-expect-error enumerated ARIA values retain their allowed tokens
      <div
        // biome-ignore lint/a11y/useValidAriaValues: invalid input verifies the public types
        aria-live="loud"
      />
    )
    const data: ElementProps<"div"> = {
      // @ts-expect-error data attributes accept scalar values in checked props objects
      "data-value": { nested: true },
    }
    const binding: ElementProps<"div"> = {
      // @ts-expect-error data signals must contain scalar values
      "data-value": Signal({ nested: true }),
    }

    expectTypeOf([hidden, live]).toExtend<Node>()
    expectTypeOf(data).toEqualTypeOf<ElementProps<"div">>()
    expectTypeOf(binding).toEqualTypeOf<ElementProps<"div">>()
  })
})
