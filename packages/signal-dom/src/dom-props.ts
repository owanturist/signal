import type { WritableSignal } from "@owanturist/signal"

import { CONTROLLED_PROPERTIES, disposeBindings, patchBinding } from "./dom-bindings"
import type { ErrorHandler } from "./error-handler"
import { runWithMonitor } from "./monitor"
import type { Props } from "./node"
import { runAsOwner } from "./owner"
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
const POINTER_CAPTURE_EVENTS = new Set(["onGotPointerCapture", "onLostPointerCapture"])
const listeners = new WeakMap<Element, Map<string, Handler>>()
const errorHandlers = new WeakMap<Element, ErrorHandler>()
const CONTENT_PROPERTIES = new Set(["innerHTML", "outerHTML", "textContent", "children"])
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
  "fontWeight",
  "gridArea",
  "gridColumn",
  "gridColumnEnd",
  "gridColumnStart",
  "gridRow",
  "gridRowEnd",
  "gridRowStart",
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

function setAttribute(element: Element, name: string, value: unknown): void {
  const attribute = attributeName(name)
  const isLiteral = attribute.startsWith("aria-") || attribute.startsWith("data-")

  if (attribute.startsWith("xlink:")) {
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

function isEventCallback(value: unknown): value is EventListener {
  return typeof value === "function"
}

function patchEvent(element: Element, name: string, value: unknown): void {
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
    }

    return
  }

  if (!isEventCallback(value)) {
    throw new TypeError(`${name} must be a function, null, or undefined.`)
  }

  if (previous !== undefined) {
    previous.callback = value

    return
  }

  const handler: Handler = {
    callback: value,
    listener: (event) =>
      runAsOwner(null, () =>
        runWithMonitor(null, () => Reflect.apply(handler.callback, element, [event])),
      ),
  }
  const next = handlers ?? new Map<string, Handler>()

  next.set(name, handler)
  listeners.set(element, next)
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
    !UNITLESS_STYLES.has(name)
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

function applyProperty(element: Element, name: string, previous: unknown, value: unknown): void {
  if (name === "ref") {
    return
  }

  if (CONTENT_PROPERTIES.has(name)) {
    throw new Error(`Use child nodes instead of the ${name} property.`)
  }

  if (EVENT_NAME.test(name)) {
    patchEvent(element, name, value)
  } else if (name === "style") {
    patchStyle(element, previous, value)
  } else if (
    element.namespaceURI === HTML_NAMESPACE &&
    name !== "className" &&
    name !== "htmlFor" &&
    name in element
  ) {
    setProperty(element, name, value)
  } else {
    setAttribute(element, name, value)
  }
}

function setProperty(element: Element, name: string, value: unknown): void {
  const current: unknown = Reflect.get(element, name)
  const reset =
    typeof current === "boolean"
      ? false
      : typeof current === "number"
        ? 0
        : typeof current === "string"
          ? ""
          : null
  const applied = Reflect.set(element, name, value ?? reset)

  if (value == null || !applied) {
    setAttribute(element, name, value)
  }
}

function patchProperty(
  scheduler: Scheduler,
  element: Element,
  name: string,
  previous: unknown,
  value: unknown,
): void {
  if (name === "ref" || EVENT_NAME.test(name) || CONTENT_PROPERTIES.has(name)) {
    applyProperty(element, name, previous, value)
  } else {
    patchBinding(
      scheduler,
      element,
      name,
      previous,
      value,
      (before, after) => applyProperty(element, name, before, after),
      errorHandlers.get(element),
    )
  }
}

function patchProps(
  scheduler: Scheduler,
  element: Element,
  previous: Props,
  next: Props,
  onError: ErrorHandler,
): void {
  errorHandlers.set(element, onError)

  runWithMonitor(null, () => {
    for (const name of Object.keys(previous)) {
      if (!(name in next)) {
        patchProperty(scheduler, element, name, previous[name], undefined)
      }
    }

    for (const [name, value] of Object.entries(next)) {
      if (
        !CONTROLLED_PROPERTIES.has(name) &&
        (!Object.is(previous[name], value) || isReadableSignal(value))
      ) {
        patchProperty(scheduler, element, name, previous[name], value)
      }
    }

    patchControlledProperties(scheduler, element, previous, next)
  })
}

function patchControlledProperties(
  scheduler: Scheduler,
  element: Element,
  previous: Props,
  next: Props,
): void {
  // Apply controlled properties last, regardless of prop order or user edits.
  for (const name of CONTROLLED_PROPERTIES) {
    if (name in next) {
      patchProperty(scheduler, element, name, previous[name], next[name])
    }
  }
}

function isRef(value: unknown): value is WritableSignal<Element | null> {
  return (
    typeof value === "object" &&
    value !== null &&
    "write" in value &&
    typeof value.write === "function"
  )
}

function writeRef(ref: unknown, element: Element | null): void {
  if (ref == null) {
    return
  }

  if (!isRef(ref)) {
    throw new TypeError("ref must be a writable signal.")
  }

  runAsOwner(null, () => runWithMonitor(null, () => ref.write(element)))
}

function validateRef(ref: unknown): void {
  if (ref != null && !isRef(ref)) {
    throw new TypeError("ref must be a writable signal.")
  }
}

function patchRef(element: Element, previous: unknown, next: unknown): void {
  if (!Object.is(previous, next)) {
    try {
      writeRef(previous, null)
      writeRef(next, element)
    } catch (error) {
      if (!errorHandlers.get(element)?.(error)) {
        throw error
      }
    }
  }
}

function disposeProps(element: Element, props: Props): void {
  disposeBindings(element)

  for (const name of listeners.get(element)?.keys() ?? []) {
    patchEvent(element, name, undefined)
  }

  listeners.delete(element)

  try {
    writeRef(props.ref, null)
  } catch (error) {
    if (!errorHandlers.get(element)?.(error)) {
      throw error
    }
  } finally {
    errorHandlers.delete(element)
  }
}

export { disposeProps, patchProps, patchRef, validateRef }
