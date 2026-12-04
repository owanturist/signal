import type { Props } from "./node"
import type { Rendered } from "./rendered"
import { ROOT_STATE, type Root } from "./root"

interface NativeElementSnapshot {
  readonly tag: string
  readonly props: Props
  readonly children: ReadonlyArray<Snapshot>
}

type Snapshot = NativeElementSnapshot | string | ReadonlyArray<Snapshot>

/**
 * Returns a plain copy of this root's current output, without exposing DOM nodes.
 * Props containers and child arrays are copied; nested application values are shared.
 */
function snapshot(root: Root): null | Snapshot {
  return snapshotRendered(root[ROOT_STATE].rendered)
}

function snapshotRendered(rendered: Rendered): null | Snapshot {
  if (rendered === null) {
    return null
  }

  switch (rendered.kind) {
    case "text":
      return rendered.value
    case "component":
      return snapshotRendered(rendered.instance.output)
    case "portal":
      return snapshotRendered(rendered.content)
    case "fragment":
      return rendered.children.flatMap((child) => snapshotRendered(child) ?? [])
    case "native":
      return {
        tag: rendered.node.tag,
        props: { ...rendered.node.props },
        children: rendered.children.flatMap((child) => snapshotRendered(child) ?? []),
      }
  }
}

export type { NativeElementSnapshot, Snapshot }
export { snapshot }
