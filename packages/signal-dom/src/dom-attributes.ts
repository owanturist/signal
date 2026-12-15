// biome-ignore-all lint/style/noExcessiveLinesPerFile: Keep native attribute types and their documentation together.
import type { ReadableSignal } from "@owanturist/signal"
import type { PropertiesHyphen, SvgPropertiesHyphen } from "csstype"

import type { AriaAttributes, AriaRole } from "./aria-attributes"
import type { Booleanish } from "./booleanish"
import type { CSSProperties } from "./css-properties"
import type { DOMAttributes } from "./dom-events"
import type { Ref } from "./dom-refs"
import type { Node } from "./node"

/** A native property value or a signal bound directly to that property. */
type Bindable<TValue> = TValue | ReadableSignal<TValue>

type BindAttributes<TAttributes> = {
  readonly [TName in keyof TAttributes]: Bindable<TAttributes[TName]>
}

interface DataAttributes {
  /**
   * Custom data exposed through element.dataset. Signals update the attribute directly.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/data-*
   */
  readonly [name: `data-${string}`]: Bindable<boolean | number | string | undefined>
}

/** Shared native element props. Custom elements can extend this with their own properties. */
interface NativeElementAttributes<TElement extends Element = Element>
  extends DOMAttributes<TElement>,
    AriaAttributes<true>,
    DataAttributes {
  /**
   * Content rendered inside the element. Signals update their own rendered content.
   */
  readonly children?: Node
  /**
   * Space-separated CSS class names, written to the HTML or SVG class attribute.
   * A signal updates the class directly.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/class
   */
  readonly className?: Bindable<string | undefined>
  /**
   * Unique identifier used by links, labels, scripts, and styles.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/id
   */
  readonly id?: Bindable<string | undefined>
  /**
   * Language of the element's content, inherited by descendants unless overridden.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang
   */
  readonly lang?: Bindable<string | undefined>
  /**
   * Inserts trusted or sanitized HTML in place of JSX children. Null or undefined restores JSX children.
   */
  readonly unsafeHTML?: string | null | undefined
  /**
   * Receives the element before effects and null on detach. Accepts a callback or writable signal. Callback use reads are untracked.
   */
  readonly ref?: Ref<TElement>
  /**
   * Accessibility role. Prefer an HTML element with matching native semantics.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles
   */
  readonly role?: Bindable<AriaRole | undefined>
  /**
   * Name of the shadow-DOM slot receiving this element.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/slot
   */
  readonly slot?: Bindable<string | undefined>
  /**
   * Inline styles as a CSS string or camelCase object, including CSS variables. A signal binds the whole style value.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style
   */
  readonly style?: Bindable<CSSProperties | string | undefined>
  /**
   * Keyboard focus order: 0 follows document order; negative values allow programmatic focus.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex
   */
  readonly tabIndex?: Bindable<number | undefined>
  /**
   * Advisory text, commonly displayed as a tooltip.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/title
   */
  readonly title?: Bindable<string | undefined>
}

type Equal<TLeft, TRight> =
  (<TValue>() => TValue extends TLeft ? false : true) extends <TValue>() => TValue extends TRight
    ? false
    : true
    ? true
    : false

/** Native DOM spellings replaced by camelCase props in the public HTML API. */
type AliasedNativeProperty =
  | "allowFullscreen"
  | "autocapitalize"
  | "autocomplete"
  | "autofocus"
  | "charset"
  | "enctype"
  | "formEnctype"
  | "spellcheck"
  | "srcdoc"
  | "srclang"
  | "srcset"

/**
 * Native writable scalar properties stay in sync with lib.dom. Readonly state,
 * methods, event handlers and DOM-owned contents are not assignable element props.
 */
type NativeProperties<TElement extends Element> = {
  readonly [TName in keyof TElement as TName extends
    | keyof NativeElementAttributes<TElement>
    | keyof HTMLAliases
    | AliasedNativeProperty
    | "innerHTML"
    | "outerHTML"
    | "innerText"
    | "outerText"
    | "textContent"
    | "nodeValue"
    | "prefix"
    ? never
    : Equal<Pick<TElement, TName>, { -readonly [TKey in TName]: TElement[TKey] }> extends true
      ? NonNullable<TElement[TName]> extends boolean | number | string
        ? TName
        : never
      : never]?: Bindable<Exclude<TElement[TName], null> | undefined>
}

interface HTMLAliases {
  /**
   * Keyboard shortcut hint used by the browser.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/accesskey
   */
  readonly accessKey?: Bindable<string | undefined>
  /**
   * Controls automatic capitalization of editable text.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/autocapitalize
   */
  readonly autoCapitalize?: Bindable<string | undefined>
  /**
   * Requests focus when the element becomes eligible for native autofocus.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/autofocus
   */
  readonly autoFocus?: Bindable<boolean | undefined>
  /**
   * Controls whether the element can be edited, including plain-text-only editing.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/contenteditable
   */
  readonly contentEditable?: Bindable<Booleanish | "inherit" | "plaintext-only" | undefined>
  /**
   * Text direction: left-to-right, right-to-left, or automatically detected.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/dir
   */
  readonly dir?: Bindable<"auto" | "ltr" | "rtl" | undefined>
  /**
   * Controls whether the element can participate in native drag and drop.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/draggable
   */
  readonly draggable?: Bindable<Booleanish | undefined>
  /**
   * Hides the element. until-found allows browser search or fragment navigation to reveal it.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/hidden
   */
  readonly hidden?: Bindable<boolean | "hidden" | "until-found" | undefined>
  /**
   * Hints which virtual keyboard to display; does not enforce input validation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode
   */
  readonly inputMode?: Bindable<
    "decimal" | "email" | "none" | "numeric" | "search" | "tel" | "text" | "url" | undefined
  >
  /**
   * Controls whether the browser checks editable content for spelling errors.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/spellcheck
   */
  readonly spellCheck?: Bindable<Booleanish | undefined>
  /**
   * Controls whether localization tools should translate this content.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/translate
   */
  readonly translate?: Bindable<"no" | "yes" | undefined>
}

type AliasedProperties<TElement extends HTMLElement> = (TElement extends {
  readonly allowFullscreen: infer TValue
}
  ? {
      /**
       * Allows an iframe to request fullscreen display.
       *
       * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#allowfullscreen
       */
      readonly allowFullScreen?: Bindable<Exclude<TValue, null> | undefined>
    }
  : object) &
  (TElement extends { readonly autocomplete: infer TValue }
    ? {
        /**
         * Hints how the browser should automatically fill in this field.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
         */
        readonly autoComplete?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object) &
  (TElement extends { readonly charset: infer TValue }
    ? {
        /**
         * Specifies the character encoding.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta#charset
         */
        readonly charSet?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object) &
  (TElement extends { readonly enctype: infer TValue }
    ? {
        /**
         * Encoding used when submitting form data.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form#enctype
         */
        readonly encType?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object) &
  (TElement extends { readonly formEnctype: infer TValue }
    ? {
        /**
         * Overrides the owning form’s submission encoding.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#formenctype
         */
        readonly formEncType?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object) &
  (TElement extends { readonly srcdoc: infer TValue }
    ? {
        /**
         * HTML markup rendered as an iframe’s document.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#srcdoc
         */
        readonly srcDoc?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object) &
  (TElement extends { readonly srclang: infer TValue }
    ? {
        /**
         * Language of a text track, given as a language tag.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/track#srclang
         */
        readonly srcLang?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object) &
  (TElement extends { readonly srcset: infer TValue }
    ? {
        /**
         * Candidate image sources with width or pixel-density descriptors.
         *
         * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img#srcset
         */
        readonly srcSet?: Bindable<Exclude<TValue, null> | undefined>
      }
    : object)

type InputType =
  | "button"
  | "checkbox"
  | "color"
  | "date"
  | "datetime-local"
  | "email"
  | "file"
  | "hidden"
  | "image"
  | "month"
  | "number"
  | "password"
  | "radio"
  | "range"
  | "reset"
  | "search"
  | "submit"
  | "tel"
  | "text"
  | "time"
  | "url"
  | "week"

interface InputAttributes {
  /**
   * Accepted file types for a file input.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#accept
   */
  readonly accept?: Bindable<string | undefined>
  /**
   * Requests a camera or microphone for file capture; user and environment select the facing mode.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#capture
   */
  readonly capture?: Bindable<boolean | "environment" | "user" | undefined>
  /**
   * ID of a datalist supplying suggestions for this input.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#list
   */
  readonly list?: Bindable<string | undefined>
  /**
   * Largest accepted value, interpreted according to the input type.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#max
   */
  readonly max?: Bindable<number | string | undefined>
  /**
   * Smallest accepted value, interpreted according to the input type.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#min
   */
  readonly min?: Bindable<number | string | undefined>
  /**
   * Allowed increment between input values, or any to allow arbitrary steps.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#step
   */
  readonly step?: Bindable<number | string | undefined>
  /**
   * Kind of input control.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#type
   */
  readonly type?: Bindable<InputType | undefined>
  /**
   * Current input value. Signals update the control; writing edits back requires an event handler.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#value
   */
  readonly value?: Bindable<number | string | undefined>
  /**
   * Initial input value; later user edits remain uncontrolled.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#value
   */
  readonly defaultValue?: Bindable<number | string | undefined>
}

interface TextareaAttributes {
  /**
   * Current text. Signals update the control; writing edits back requires an event handler.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/textarea#value
   */
  readonly value?: Bindable<number | string | undefined>
  /**
   * Initial text; later user edits remain uncontrolled.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/textarea
   */
  readonly defaultValue?: Bindable<number | string | undefined>
}

interface SelectAttributes {
  /**
   * Current selected value. Signals update the control; writing selection changes back requires an event handler.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select#value
   */
  readonly value?: Bindable<number | string | undefined>
}

interface OptionAttributes {
  /**
   * Value submitted when this option is selected.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/option#value
   */
  readonly value?: Bindable<number | string | undefined>
}

interface LabelAttributes {
  /**
   * IDs of associated controls. For a label, identifies its labeled control.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/label#for
   */
  readonly for?: Bindable<string | undefined>
  /**
   * Alias of for, identifying the associated controls.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/label#for
   */
  readonly htmlFor?: Bindable<string | undefined>
}

interface ButtonAttributes {
  /**
   * Button behavior: submit a form, reset it, or perform an application action.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#type
   */
  readonly type?: Bindable<"button" | "reset" | "submit" | undefined>
  /**
   * Value submitted with this button when it submits its form.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#value
   */
  readonly value?: Bindable<number | string | undefined>
}

interface MetaAttributes {
  /**
   * Specifies the document character encoding.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta#charset
   */
  readonly charSet?: Bindable<string | undefined>
}

interface HTMLSpecificAttributes {
  button: ButtonAttributes
  input: InputAttributes
  label: LabelAttributes
  meta: MetaAttributes
  option: OptionAttributes
  output: LabelAttributes
  select: SelectAttributes
  textarea: TextareaAttributes
}

type HTMLSpecificTag<TElement extends HTMLElement> = {
  [TTag in keyof HTMLSpecificAttributes]: TElement extends HTMLElementTagNameMap[TTag]
    ? TTag
    : never
}[keyof HTMLSpecificAttributes]

// Preserve the DOM-element generic used by HTMLAttributes while selecting overrides by tag.
type HTMLSpecific<TElement extends HTMLElement> = [HTMLSpecificTag<TElement>] extends [never]
  ? object
  : HTMLSpecificAttributes[HTMLSpecificTag<TElement>]

type FormAttributes<TElement extends HTMLElement> = TElement extends
  | HTMLButtonElement
  | HTMLFieldSetElement
  | HTMLInputElement
  | HTMLObjectElement
  | HTMLOutputElement
  | HTMLSelectElement
  | HTMLTextAreaElement
  ? {
      /**
       * ID of the form owning this control.
       *
       * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/form
       */
      readonly form?: Bindable<string | undefined>
    }
  : object

/** Element-specific HTML props, native events, refs and signal bindings. */
type HTMLAttributes<TElement extends HTMLElement = HTMLElement> =
  NativeElementAttributes<TElement> &
    Omit<NativeProperties<TElement>, keyof HTMLSpecific<TElement>> &
    AliasedProperties<TElement> &
    HTMLAliases &
    HTMLSpecific<TElement> &
    FormAttributes<TElement>

/** Select the documented CSS declarations for SVG presentation attributes. */
type SVGPresentationAttributes = Pick<
  PropertiesHyphen<number | string>,
  keyof SvgPropertiesHyphen<number | string>
>

interface SVGValues extends BindAttributes<SVGPresentationAttributes> {
  /**
   * Color space used when interpolating gradients, animations, and compositing.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/color-interpolation
   */
  readonly "color-interpolation"?: Bindable<
    SvgPropertiesHyphen<number | string>["color-interpolation"] | undefined
  >
  /**
   * Hint allowing a renderer to trade color fidelity for rendering speed.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/color-rendering
   */
  readonly "color-rendering"?: Bindable<
    SvgPropertiesHyphen<number | string>["color-rendering"] | undefined
  >
  /**
   * Legacy glyph orientation in vertical text. Prefer the CSS text-orientation property.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/glyph-orientation-vertical
   * @deprecated Use text-orientation instead.
   */
  readonly "glyph-orientation-vertical"?: Bindable<
    SvgPropertiesHyphen<number | string>["glyph-orientation-vertical"]
  >
  /**
   * Declares the namespace used by legacy XLink attributes.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Namespaces_Crash_Course
   */
  readonly "xmlns:xlink"?: Bindable<string | undefined>
  /**
   * References another resource using the legacy XLink syntax. Prefer href.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/xlink:href
   */
  readonly "xlink:href"?: Bindable<string | undefined>
  /**
   * Specifies the language of the element’s text.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/xml:lang
   */
  readonly "xml:lang"?: Bindable<string | undefined>
  /**
   * Controls legacy whitespace preservation. Prefer the CSS white-space property.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/xml:space
   */
  readonly "xml:space"?: Bindable<"default" | "preserve" | undefined>
  /**
   * Controls whether repeated animations build on previous results.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/accumulate
   */
  readonly accumulate?: Bindable<"none" | "sum" | undefined>
  /**
   * Controls whether animation values replace or add to the underlying value.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/additive
   */
  readonly additive?: Bindable<"replace" | "sum" | undefined>
  /**
   * Scales the output of a gamma component-transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/amplitude
   */
  readonly amplitude?: Bindable<number | string | undefined>
  /**
   * Names the attribute being animated.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/attributeName
   */
  readonly attributeName?: Bindable<string | undefined>
  /**
   * Selects the namespace in which the animated attribute is resolved.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/attributeType
   */
  readonly attributeType?: Bindable<string | undefined>
  /**
   * Horizontal angle of a distant light source, in degrees.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/azimuth
   */
  readonly azimuth?: Bindable<number | string | undefined>
  /**
   * Base frequency used to generate a turbulence filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/baseFrequency
   */
  readonly baseFrequency?: Bindable<number | string | undefined>
  /**
   * Specifies when an animation starts.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/begin
   */
  readonly begin?: Bindable<number | string | undefined>
  /**
   * Adds an offset to the result of a convolution filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/bias
   */
  readonly bias?: Bindable<number | string | undefined>
  /**
   * Specifies a relative change for an animation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/by
   */
  readonly by?: Bindable<number | string | undefined>
  /**
   * Selects how values are interpolated during an animation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/calcMode
   */
  readonly calcMode?: Bindable<"discrete" | "linear" | "paced" | "spline" | undefined>
  /**
   * Selects the coordinate system for a clipping path.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/clipPathUnits
   */
  readonly clipPathUnits?: Bindable<string | undefined>
  /**
   * Horizontal center coordinate.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/cx
   */
  readonly cx?: Bindable<number | string | undefined>
  /**
   * Vertical center coordinate.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/cy
   */
  readonly cy?: Bindable<number | string | undefined>
  /**
   * Path commands defining a shape.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/d
   */
  readonly d?: Bindable<string | undefined>
  /**
   * Controls the intensity of diffuse lighting.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/diffuseConstant
   */
  readonly diffuseConstant?: Bindable<number | string | undefined>
  /**
   * Divides the result of a convolution filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/divisor
   */
  readonly divisor?: Bindable<number | string | undefined>
  /**
   * Duration of one animation iteration.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/dur
   */
  readonly dur?: Bindable<number | string | undefined>
  /**
   * Horizontal offset; text elements can specify a list of offsets.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/dx
   */
  readonly dx?: Bindable<number | string | undefined>
  /**
   * Vertical offset; text elements can specify a list of offsets.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/dy
   */
  readonly dy?: Bindable<number | string | undefined>
  /**
   * Controls how a convolution filter samples beyond image boundaries.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/edgeMode
   */
  readonly edgeMode?: Bindable<"duplicate" | "none" | "wrap" | undefined>
  /**
   * Vertical angle of a distant light source, in degrees.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/elevation
   */
  readonly elevation?: Bindable<number | string | undefined>
  /**
   * Specifies when an animation ends.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/end
   */
  readonly end?: Bindable<number | string | undefined>
  /**
   * Exponent used by a gamma component-transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/exponent
   */
  readonly exponent?: Bindable<number | string | undefined>
  /**
   * References a filter applied to the element.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/filter
   */
  readonly filter?: Bindable<string | undefined>
  /**
   * Selects the coordinate system for the filter region.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/filterUnits
   */
  readonly filterUnits?: Bindable<string | undefined>
  /**
   * Starting value of an animation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/from
   */
  readonly from?: Bindable<number | string | undefined>
  /**
   * Horizontal coordinate of a radial gradient’s focal point.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/fx
   */
  readonly fx?: Bindable<number | string | undefined>
  /**
   * Vertical coordinate of a radial gradient’s focal point.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/fy
   */
  readonly fy?: Bindable<number | string | undefined>
  /**
   * Additional transformation applied to a gradient.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/gradientTransform
   */
  readonly gradientTransform?: Bindable<string | undefined>
  /**
   * Selects the coordinate system for gradient coordinates.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/gradientUnits
   */
  readonly gradientUnits?: Bindable<string | undefined>
  /**
   * Height of the element or its rendering region.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/height
   */
  readonly height?: Bindable<number | string | undefined>
  /**
   * References another element or resource.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/href
   */
  readonly href?: Bindable<string | undefined>
  /**
   * Selects the input image for a filter primitive.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/in
   */
  readonly in?: Bindable<string | undefined>
  /**
   * Selects the second input image for a filter primitive.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/in2
   */
  readonly in2?: Bindable<string | undefined>
  /**
   * Constant offset in a linear component-transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/intercept
   */
  readonly intercept?: Bindable<number | string | undefined>
  /**
   * Coefficient of the product term in arithmetic compositing.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/k1
   */
  readonly k1?: Bindable<number | string | undefined>
  /**
   * Coefficient of the first input in arithmetic compositing.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/k2
   */
  readonly k2?: Bindable<number | string | undefined>
  /**
   * Coefficient of the second input in arithmetic compositing.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/k3
   */
  readonly k3?: Bindable<number | string | undefined>
  /**
   * Constant term in arithmetic compositing.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/k4
   */
  readonly k4?: Bindable<number | string | undefined>
  /**
   * Convolution kernel coefficients, listed in row order.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/kernelMatrix
   */
  readonly kernelMatrix?: Bindable<string | undefined>
  /**
   * Spacing between samples in a convolution or lighting filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/kernelUnitLength
   */
  readonly kernelUnitLength?: Bindable<number | string | undefined>
  /**
   * Positions along a motion path corresponding to keyTimes.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/keyPoints
   */
  readonly keyPoints?: Bindable<string | undefined>
  /**
   * Cubic Bézier control points for spline animation intervals.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/keySplines
   */
  readonly keySplines?: Bindable<string | undefined>
  /**
   * Normalized times corresponding to an animation’s values.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/keyTimes
   */
  readonly keyTimes?: Bindable<string | undefined>
  /**
   * Controls whether text fitting adjusts spacing alone or also glyph sizes.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/lengthAdjust
   */
  readonly lengthAdjust?: Bindable<"spacing" | "spacingAndGlyphs" | undefined>
  /**
   * Limits the illumination cone of a spotlight, in degrees.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/limitingConeAngle
   */
  readonly limitingConeAngle?: Bindable<number | string | undefined>
  /**
   * Height of a marker’s viewport.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/markerHeight
   */
  readonly markerHeight?: Bindable<number | string | undefined>
  /**
   * Selects how marker dimensions relate to the referencing stroke.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/markerUnits
   */
  readonly markerUnits?: Bindable<string | undefined>
  /**
   * Width of a marker’s viewport.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/markerWidth
   */
  readonly markerWidth?: Bindable<number | string | undefined>
  /**
   * Selects the coordinate system for a mask’s contents.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/maskContentUnits
   */
  readonly maskContentUnits?: Bindable<string | undefined>
  /**
   * Selects the coordinate system for a mask’s bounds.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/maskUnits
   */
  readonly maskUnits?: Bindable<string | undefined>
  /**
   * Maximum duration of an animation’s active period.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/max
   */
  readonly max?: Bindable<number | string | undefined>
  /**
   * Minimum duration of an animation’s active period.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/min
   */
  readonly min?: Bindable<number | string | undefined>
  /**
   * Selects how a blend filter combines its inputs.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/mode
   */
  readonly mode?: Bindable<string | undefined>
  /**
   * Number of noise layers used by a turbulence filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/numOctaves
   */
  readonly numOctaves?: Bindable<number | string | undefined>
  /**
   * Position of a gradient stop or offset in a transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/offset
   */
  readonly offset?: Bindable<number | string | undefined>
  /**
   * Selects a compositing or morphology operation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/operator
   */
  readonly operator?: Bindable<string | undefined>
  /**
   * Dimensions of a convolution kernel.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/order
   */
  readonly order?: Bindable<number | string | undefined>
  /**
   * Orientation of a marker relative to its path.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/orient
   */
  readonly orient?: Bindable<number | string | undefined>
  /**
   * Path followed by a motion animation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/path
   */
  readonly path?: Bindable<string | undefined>
  /**
   * Author-defined total path length used to scale distance calculations.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pathLength
   */
  readonly pathLength?: Bindable<number | string | undefined>
  /**
   * Selects the coordinate system for a pattern’s contents.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/patternContentUnits
   */
  readonly patternContentUnits?: Bindable<string | undefined>
  /**
   * Additional transformation applied to a pattern.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/patternTransform
   */
  readonly patternTransform?: Bindable<string | undefined>
  /**
   * Selects the coordinate system for a pattern tile’s bounds.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/patternUnits
   */
  readonly patternUnits?: Bindable<string | undefined>
  /**
   * Coordinate pairs defining a polygon or polyline.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/points
   */
  readonly points?: Bindable<string | undefined>
  /**
   * Horizontal coordinate toward which a spotlight points.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pointsAtX
   */
  readonly pointsAtX?: Bindable<number | string | undefined>
  /**
   * Vertical coordinate toward which a spotlight points.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pointsAtY
   */
  readonly pointsAtY?: Bindable<number | string | undefined>
  /**
   * Depth coordinate toward which a spotlight points.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pointsAtZ
   */
  readonly pointsAtZ?: Bindable<number | string | undefined>
  /**
   * Controls alignment and scaling when fitting a viewBox into its viewport.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/preserveAspectRatio
   */
  readonly preserveAspectRatio?: Bindable<string | undefined>
  /**
   * Selects the coordinate system for filter primitive lengths.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/primitiveUnits
   */
  readonly primitiveUnits?: Bindable<string | undefined>
  /**
   * Radius of a circle or radial gradient.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/r
   */
  readonly r?: Bindable<number | string | undefined>
  /**
   * Radius used by a morphology filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/radius
   */
  readonly radius?: Bindable<number | string | undefined>
  /**
   * Horizontal reference point of a marker or symbol.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/refX
   */
  readonly refX?: Bindable<number | string | undefined>
  /**
   * Vertical reference point of a marker or symbol.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/refY
   */
  readonly refY?: Bindable<number | string | undefined>
  /**
   * Number of times an animation repeats, or indefinite.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/repeatCount
   */
  readonly repeatCount?: Bindable<number | string | undefined>
  /**
   * Total duration over which an animation repeats.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/repeatDur
   */
  readonly repeatDur?: Bindable<number | string | undefined>
  /**
   * Controls whether an animation can restart while active or after completion.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/restart
   */
  readonly restart?: Bindable<"always" | "never" | "whenNotActive" | undefined>
  /**
   * Names a filter result so later primitives can reference it.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/result
   */
  readonly result?: Bindable<string | undefined>
  /**
   * Rotation applied to text characters or a motion animation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/rotate
   */
  readonly rotate?: Bindable<number | string | undefined>
  /**
   * Horizontal radius of an ellipse or rounded rectangle corner.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/rx
   */
  readonly rx?: Bindable<number | string | undefined>
  /**
   * Vertical radius of an ellipse or rounded rectangle corner.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/ry
   */
  readonly ry?: Bindable<number | string | undefined>
  /**
   * Scale factor used by a displacement filter.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/scale
   */
  readonly scale?: Bindable<number | string | undefined>
  /**
   * Initial seed for a turbulence filter’s random number generator.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/seed
   */
  readonly seed?: Bindable<number | string | undefined>
  /**
   * Multiplier in a linear component-transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/slope
   */
  readonly slope?: Bindable<number | string | undefined>
  /**
   * Controls spacing along a text path.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/spacing
   */
  readonly spacing?: Bindable<number | string | undefined>
  /**
   * Controls the intensity of specular lighting.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/specularConstant
   */
  readonly specularConstant?: Bindable<number | string | undefined>
  /**
   * Controls the concentration of specular lighting or a spotlight.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/specularExponent
   */
  readonly specularExponent?: Bindable<number | string | undefined>
  /**
   * Controls how a gradient extends beyond its start and end.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/spreadMethod
   */
  readonly spreadMethod?: Bindable<"pad" | "reflect" | "repeat" | undefined>
  /**
   * Starting text position along a path.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/startOffset
   */
  readonly startOffset?: Bindable<number | string | undefined>
  /**
   * Standard deviation of a Gaussian blur.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/stdDeviation
   */
  readonly stdDeviation?: Bindable<number | string | undefined>
  /**
   * Controls whether turbulence tiles join seamlessly.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/stitchTiles
   */
  readonly stitchTiles?: Bindable<"noStitch" | "stitch" | undefined>
  /**
   * Scales the height represented by the input alpha channel for lighting.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/surfaceScale
   */
  readonly surfaceScale?: Bindable<number | string | undefined>
  /**
   * Limits rendering to matching user language preferences.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/systemLanguage
   */
  readonly systemLanguage?: Bindable<string | undefined>
  /**
   * Values used by a table or discrete component-transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/tableValues
   */
  readonly tableValues?: Bindable<string | undefined>
  /**
   * Horizontal position of the convolution kernel’s target.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/targetX
   */
  readonly targetX?: Bindable<number | string | undefined>
  /**
   * Vertical position of the convolution kernel’s target.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/targetY
   */
  readonly targetY?: Bindable<number | string | undefined>
  /**
   * Desired rendered length of the text.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/textLength
   */
  readonly textLength?: Bindable<number | string | undefined>
  /**
   * Ending value of an animation.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/to
   */
  readonly to?: Bindable<number | string | undefined>
  /**
   * Transformations applied to the element and its descendants.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/transform
   */
  readonly transform?: Bindable<string | undefined>
  /**
   * Element-specific kind, such as a transform or component-transfer function.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/type
   */
  readonly type?: Bindable<string | undefined>
  /**
   * Sequence of values used by an animation or filter primitive.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/values
   */
  readonly values?: Bindable<string | undefined>
  /**
   * User-space rectangle mapped to the viewport: min-x, min-y, width, height.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/viewBox
   */
  readonly viewBox?: Bindable<string | undefined>
  /**
   * Width of the element or its rendering region.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/width
   */
  readonly width?: Bindable<number | string | undefined>
  /**
   * Horizontal position.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/x
   */
  readonly x?: Bindable<number | string | undefined>
  /**
   * Horizontal coordinate of the first point.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/x1
   */
  readonly x1?: Bindable<number | string | undefined>
  /**
   * Horizontal coordinate of the second point.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/x2
   */
  readonly x2?: Bindable<number | string | undefined>
  /**
   * Input color channel used for horizontal displacement.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/xChannelSelector
   */
  readonly xChannelSelector?: Bindable<"A" | "B" | "G" | "R" | undefined>
  /**
   * Declares the SVG XML namespace.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Namespaces_Crash_Course
   */
  readonly xmlns?: Bindable<string | undefined>
  /**
   * Vertical position.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/y
   */
  readonly y?: Bindable<number | string | undefined>
  /**
   * Vertical coordinate of the first point.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/y1
   */
  readonly y1?: Bindable<number | string | undefined>
  /**
   * Vertical coordinate of the second point.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/y2
   */
  readonly y2?: Bindable<number | string | undefined>
  /**
   * Input color channel used for vertical displacement.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/yChannelSelector
   */
  readonly yChannelSelector?: Bindable<"A" | "B" | "G" | "R" | undefined>
  /**
   * Depth coordinate of a light source.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/z
   */
  readonly z?: Bindable<number | string | undefined>
}

/** SVG attribute names preserve their native spelling, including hyphens. */
type SVGAttributes<TElement extends SVGElement = SVGElement> = NativeElementAttributes<TElement> &
  SVGValues

type NativeElements = {
  [TTag in
    | keyof HTMLElementTagNameMap
    | keyof SVGElementTagNameMap]: TTag extends keyof HTMLElementTagNameMap
    ? HTMLAttributes<HTMLElementTagNameMap[TTag]>
    : TTag extends keyof SVGElementTagNameMap
      ? SVGAttributes<SVGElementTagNameMap[TTag]>
      : never
}

/** Augment this interface to register custom element names and their props. */
interface IntrinsicElements extends NativeElements {}

export type { Bindable, HTMLAttributes, IntrinsicElements, NativeElementAttributes, SVGAttributes }
