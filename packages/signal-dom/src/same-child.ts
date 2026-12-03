import { type Props, isElement } from "./node"

function sameProps(previous: Props, next: Props): boolean {
  const keys = Object.keys(previous)

  return (
    keys.length === Object.keys(next).length &&
    keys.every(
      (key) =>
        Object.hasOwn(next, key) &&
        (key === "children"
          ? sameChild(previous[key], next[key])
          : Object.is(previous[key], next[key])),
    )
  )
}

/**
 * Compares supplied child inputs without treating freshly created JSX nodes as
 * changed props. Used when a boundary can reuse its pending or failed attempt.
 */
function sameChild(previous: unknown, next: unknown): boolean {
  if (Object.is(previous, next)) {
    return true
  }

  if (Array.isArray(previous) && Array.isArray(next)) {
    return (
      previous.length === next.length &&
      previous.every((child, index) => sameChild(child, next[index]))
    )
  }

  if (!(isElement(previous) && isElement(next)) || previous.key !== next.key) {
    return false
  }

  if (previous.kind === "native" && next.kind === "native") {
    return (
      previous.tag === next.tag &&
      sameProps(previous.props, next.props) &&
      sameChild(previous.children, next.children)
    )
  }

  return (
    previous.kind === "component" &&
    next.kind === "component" &&
    previous.type === next.type &&
    sameProps(previous.props, next.props)
  )
}

export { sameChild }
