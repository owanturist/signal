// biome-ignore lint/style/noExcessiveLinesPerFile: Keep native property application and its lifecycle cleanup together.
import type { Commit } from "./commit"
import { EMPTY_PROVIDERS, type ProviderEnvironment, runWithProviders } from "./context-environment"
import { isContainer } from "./dom"
import { CONTROLLED_PROPERTIES, disposeBindings, patchBinding } from "./dom-bindings"
import { writeRef } from "./dom-refs"
import {
  isSelect,
  optionSelect,
  restoreSelectValue,
  setSelectControl,
  setSelectValue,
} from "./dom-select"
import { captureError } from "./error-handler"
import type { Instance } from "./instance"
import { runWithMonitor, untrackedMonitor } from "./monitor"
import type { Props } from "./node"
import { runAsOwner } from "./owner"
import type { Preparation } from "./preparation"
import { isReadableSignal } from "./readable-signal"
import type { Scheduler } from "./scheduler"

interface Handler {
  callback: EventListener
  readonly listener: EventListener
}

const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml"
const XLINK_NAMESPACE = "http://www.w3.org/1999/xlink"
const EVENT_NAME = /^on(?<event>.+?)(?<capture>Capture)?$/u
const CAPITAL_LETTER = /[A-Z]/gu
const MS_PREFIX = /^ms-/u
const STYLE_VENDOR_PREFIX = /^(?:Webkit|Moz|ms|O)(?<initial>[A-Z])/u
const POINTER_CAPTURE_EVENTS = new Set(["onGotPointerCapture", "onLostPointerCapture"])
const listeners = new WeakMap<Element, Map<string, Handler>>()
const attachedRefs = new WeakMap<
  Element,
  { readonly ref: unknown; providers: ProviderEnvironment }
>()
const providers = new WeakMap<Element, ProviderEnvironment>()
const errorBoundaries = new WeakMap<Element, Instance | null>()
const CONTENT_PROPERTIES = new Set(["innerHTML", "outerHTML", "textContent", "children"])
const ENUMERATED_ATTRIBUTES = new Set(["contenteditable", "draggable", "spellcheck", "translate"])
const UNITLESS_STYLES = new Set([
  "animationIterationCount",
  "aspectRatio",
  "borderImageOutset",
  "borderImageSlice",
  "borderImageWidth",
  "columnCount",
  "fillOpacity",
  "flex",
  "flexGrow",
  "flexShrink",
  "fontSizeAdjust",
  "fontWeight",
  "gridArea",
  "gridColumn",
  "gridColumnEnd",
  "gridColumnStart",
  "gridRow",
  "gridRowEnd",
  "gridRowStart",
  "lineClamp",
  "lineHeight",
  "opacity",
  "order",
  "orphans",
  "scale",
  "strokeDasharray",
  "strokeDashoffset",
  "strokeMiterlimit",
  "strokeOpacity",
  "strokeWidth",
  "tabSize",
  "widows",
  "zIndex",
  "zoom",
])

function attributeName(name: string): string {
  switch (name) {
    case "className": {
      return "class"
    }

    case "htmlFor": {
      return "for"
    }

    default: {
      return name
    }
  }
}

function setAttribute(element: Element, name: string, value: unknown, commit?: Commit): void {
  const attribute = attributeName(name)
  const isLiteral =
    attribute.startsWith("aria-") ||
    attribute.startsWith("data-") ||
    ENUMERATED_ATTRIBUTES.has(attribute.toLowerCase())

  const namespace = attribute.startsWith("xlink:") ? XLINK_NAMESPACE : null
  rememberAttribute(element, attribute, namespace, commit)

  if (namespace !== null) {
    if (value == null || value === false) {
      element.removeAttributeNS(XLINK_NAMESPACE, attribute.slice("xlink:".length))
    } else {
      element.setAttributeNS(XLINK_NAMESPACE, attribute, String(value))
    }
  } else if (value == null || (value === false && !isLiteral)) {
    element.removeAttribute(attribute)
  } else {
    element.setAttribute(attribute, value === true && !isLiteral ? "" : String(value))
  }
}

function rememberAttribute(
  element: Element,
  attribute: string,
  namespace: string | null,
  commit?: Commit,
): void {
  if (commit === undefined) {
    return
  }

  const localName = namespace === null ? attribute : attribute.slice("xlink:".length)
  const previous =
    namespace === null
      ? element.getAttribute(attribute)
      : element.getAttributeNS(namespace, localName)

  commit.record(() => {
    if (namespace === null) {
      if (previous === null) {
        element.removeAttribute(attribute)
      } else {
        element.setAttribute(attribute, previous)
      }
    } else if (previous === null) {
      element.removeAttributeNS(namespace, localName)
    } else {
      element.setAttributeNS(namespace, attribute, previous)
    }
  })
}

function isEventCallback(value: unknown): value is EventListener {
  return typeof value === "function"
}

function patchEvent(element: Element, name: string, value: unknown, commit?: Commit): void {
  const match = EVENT_NAME.exec(name)
  const capture = match?.groups?.capture !== undefined && !POINTER_CAPTURE_EVENTS.has(name)
  const eventName = capture
    ? match?.groups?.event?.toLowerCase()
    : name.slice("on".length).toLowerCase()

  if (!eventName) {
    return
  }

  const type = eventName === "doubleclick" ? "dblclick" : eventName
  const handlers = listeners.get(element)
  const previous = handlers?.get(name)

  if (value == null || value === false) {
    if (previous !== undefined) {
      element.removeEventListener(type, previous.listener, capture)
      handlers?.delete(name)
      commit?.record(() => {
        handlers?.set(name, previous)
        element.addEventListener(type, previous.listener, capture)
      })
    }

    return
  }

  if (!isEventCallback(value)) {
    throw new TypeError(`The "${name}" prop must be a function, null, or undefined.`)
  }

  if (previous !== undefined) {
    const { callback } = previous

    commit?.record(() => {
      previous.callback = callback
    })
    previous.callback = value

    return
  }

  const handler: Handler = {
    callback: value,
    listener: (event) =>
      runAsOwner("event-handler", () =>
        runWithProviders(providers.get(element) ?? EMPTY_PROVIDERS, () =>
          runWithMonitor(untrackedMonitor, () => Reflect.apply(handler.callback, element, [event])),
        ),
      ),
  }
  const next = handlers ?? new Map<string, Handler>()

  next.set(name, handler)
  listeners.set(element, next)
  commit?.record(() => {
    element.removeEventListener(type, handler.listener, capture)
    next.delete(name)
  })
  element.addEventListener(type, handler.listener, capture)
}

function styleName(name: string): string {
  return name.startsWith("--")
    ? name
    : name
        .replace(CAPITAL_LETTER, (letter) => `-${letter.toLowerCase()}`)
        .replace(MS_PREFIX, "-ms-")
}

function styleValue(name: string, value: unknown): string {
  if (value == null || typeof value === "boolean") {
    return ""
  }

  return typeof value === "number" &&
    value !== 0 &&
    !name.startsWith("--") &&
    !UNITLESS_STYLES.has(
      name.replace(STYLE_VENDOR_PREFIX, (_prefix, initial: string) => initial.toLowerCase()),
    )
    ? `${value}px`
    : String(value)
}

function patchStyle(element: Element, previous: unknown, next: unknown): void {
  if (!("style" in element)) {
    return
  }

  // biome-ignore lint/nursery/noUnsafeTypeAssertion: HTML and SVG elements expose a CSSStyleDeclaration
  const style = element.style as CSSStyleDeclaration

  if (typeof next === "string") {
    style.cssText = next

    return
  }

  if (typeof previous === "string" || next == null) {
    style.cssText = ""
  }

  const before = previous !== null && typeof previous === "object" ? previous : {}
  const after = next !== null && typeof next === "object" ? next : {}

  for (const name of Object.keys(before)) {
    if (!(name in after)) {
      style.removeProperty(styleName(name))
    }
  }

  for (const [name, value] of Object.entries(after)) {
    style.setProperty(styleName(name), styleValue(name, value))
  }
}

function applyProperty(
  element: Element,
  name: string,
  previous: unknown,
  value: unknown,
  commit?: Commit,
): void {
  if (name === "ref") {
    return
  }

  if (CONTENT_PROPERTIES.has(name)) {
    throw new Error(`Use child nodes instead of the "${name}" property.`)
  }

  if (EVENT_NAME.test(name)) {
    patchEvent(element, name, value, commit)
  } else if (name === "style") {
    rememberAttribute(element, "style", null, commit)
    patchStyle(element, previous, value)
  } else if (ENUMERATED_ATTRIBUTES.has(name.toLowerCase())) {
    setAttribute(element, name, value, commit)
  } else if (
    element.namespaceURI === HTML_NAMESPACE &&
    name !== "className" &&
    name !== "htmlFor" &&
    name in element
  ) {
    setProperty(element, name, value, commit)
  } else {
    setAttribute(element, name, value, commit)
  }
}

function rememberCheckedRadio(
  element: Element,
  current: unknown,
  value: unknown,
  commit: Commit,
): void {
  if (element.localName !== "input" || current !== false || !value) {
    return
  }

  // biome-ignore lint/nursery/noUnsafeTypeAssertion: Property application only reaches HTML elements here.
  const input = element as HTMLInputElement
  const { form, name, type } = input
  const root = input.getRootNode()

  if (type !== "radio" || name === "") {
    return
  }

  const container =
    root === input.ownerDocument ? input.ownerDocument : isContainer(root) ? root : null

  // Include radios associated with a form through the form attribute.
  for (const candidate of container?.querySelectorAll<HTMLInputElement>("input:checked") ?? []) {
    if (
      candidate !== input &&
      candidate.type === "radio" &&
      candidate.name === name &&
      candidate.form === form
    ) {
      commit.record(() => {
        candidate.checked = true
      })
    }
  }
}

function setProperty(element: Element, name: string, value: unknown, commit?: Commit): void {
  if (name === "value" && isSelect(element)) {
    setSelectValue(element, value, commit)
    if (value == null) {
      setAttribute(element, name, value, commit)
    }
    return
  }

  const select =
    element.localName === "option" && (name === "value" || name === "selected")
      ? optionSelect(element.parentNode, element)
      : null

  commit?.changeOptions(select)
  setNativeProperty(element, name, value, commit)
  if (commit === undefined) {
    restoreSelectValue(select)
  }
}

function setNativeProperty(element: Element, name: string, value: unknown, commit?: Commit): void {
  const current: unknown = Reflect.get(element, name)

  if (commit !== undefined && name === "checked") {
    rememberCheckedRadio(element, current, value, commit)
  }

  const reset =
    typeof current === "boolean"
      ? false
      : typeof current === "number"
        ? 0
        : typeof current === "string"
          ? ""
          : null
  rememberAttribute(element, attributeName(name), null, commit)
  const applied = Reflect.set(element, name, value ?? reset)

  if (applied) {
    commit?.record(() => {
      Reflect.set(element, name, current)
    })
  }

  if (value == null || !applied) {
    setAttribute(element, name, value, commit)
  }
}

function patchProperty(
  scheduler: Scheduler,
  element: Element,
  name: string,
  previous: unknown,
  value: unknown,
  preparation: Preparation,
): void {
  if (name === "ref" || EVENT_NAME.test(name) || CONTENT_PROPERTIES.has(name)) {
    applyProperty(element, name, previous, value, preparation.commit)
  } else {
    patchBinding(
      scheduler,
      element,
      name,
      previous,
      value,
      (before, after, commit) => applyProperty(element, name, before, after, commit),
      errorBoundaries.get(element) ?? null,
      preparation,
    )
  }
}

function patchProps(
  scheduler: Scheduler,
  element: Element,
  previous: Props,
  next: Props,
  errorBoundary: Instance | null,
  environment: ProviderEnvironment,
  preparation: Preparation,
): void {
  const previousBoundary = errorBoundaries.get(element)
  const previousEnvironment = providers.get(element)
  const attached = attachedRefs.get(element)
  const refEnvironment = attached?.providers

  preparation.commit.record(() => {
    errorBoundaries.set(element, previousBoundary ?? null)
    providers.set(element, previousEnvironment ?? EMPTY_PROVIDERS)
    if (attached !== undefined && refEnvironment !== undefined) {
      attached.providers = refEnvironment
    }
  })
  errorBoundaries.set(element, errorBoundary)
  providers.set(element, environment)
  if (attached !== undefined) {
    attached.providers = environment
  }

  runWithMonitor(null, () => {
    for (const name of Object.keys(previous)) {
      if (!(name in next)) {
        patchProperty(scheduler, element, name, previous[name], undefined, preparation)
      }
    }

    for (const [name, value] of Object.entries(next)) {
      if (
        !CONTROLLED_PROPERTIES.has(name) &&
        (!Object.is(previous[name], value) || isReadableSignal(value))
      ) {
        patchProperty(scheduler, element, name, previous[name], value, preparation)
      }
    }

    patchControlledProperties(scheduler, element, previous, next, preparation)
  })
  if (isSelect(element) && !("value" in next)) {
    setSelectControl(element, undefined, preparation.commit)
  }
}

function patchControlledProperties(
  scheduler: Scheduler,
  element: Element,
  previous: Props,
  next: Props,
  preparation: Preparation,
): void {
  // Apply controlled properties last, regardless of prop order or user edits.
  for (const name of CONTROLLED_PROPERTIES) {
    if (name in next) {
      patchProperty(scheduler, element, name, previous[name], next[name], preparation)
    }
  }
}

function patchRef(element: Element, previous: unknown, next: unknown): void {
  if (!Object.is(previous, next)) {
    try {
      const attached = attachedRefs.get(element)

      attachedRefs.delete(element)
      writeRef(attached?.ref, null, attached?.providers ?? EMPTY_PROVIDERS)
      // Retain attempted attachments too: a callback may assign the element before throwing.
      const environment = providers.get(element) ?? EMPTY_PROVIDERS
      attachedRefs.set(element, { ref: next, providers: environment })
      writeRef(next, element, environment)
    } catch (error) {
      if (!captureError(errorBoundaries.get(element) ?? null, error)) {
        throw error
      }
    }
  }
}

function disposeProps(element: Element): void {
  disposeBindings(element)
  if (isSelect(element)) {
    setSelectControl(element, undefined)
  }

  for (const name of listeners.get(element)?.keys() ?? []) {
    patchEvent(element, name, undefined)
  }

  listeners.delete(element)

  const attached = attachedRefs.get(element)

  attachedRefs.delete(element)

  try {
    writeRef(attached?.ref, null, attached?.providers ?? EMPTY_PROVIDERS)
  } catch (error) {
    if (!captureError(errorBoundaries.get(element) ?? null, error)) {
      throw error
    }
  } finally {
    errorBoundaries.delete(element)
    providers.delete(element)
  }
}

export { disposeProps, patchProps, patchRef }
