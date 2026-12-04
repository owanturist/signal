import { type Container, nodes, remove } from "./dom"
import { disposeProps } from "./dom-props"
import { optionSelect, restoreSelectValue } from "./dom-select"
import type { Instance } from "./instance"
import type { NativeElement } from "./node"

interface RenderedNativeElement {
  readonly kind: "native"
  readonly node: NativeElement
  readonly children: ReadonlyArray<Rendered>
  readonly dom: Element | null
}

interface RenderedText {
  readonly kind: "text"
  readonly value: string
  readonly dom: Text | null
}

interface RenderedComponent {
  readonly kind: "component"
  readonly instance: Instance
}

interface RenderedFragment {
  readonly kind: "fragment"
  readonly children: ReadonlyArray<Rendered>
  readonly anchor: Comment | null
}

interface RenderedPortal {
  readonly kind: "portal"
  readonly target: Container
  readonly start: Comment | null
  readonly anchor: Comment | null
  readonly content: Rendered
}

type Rendered =
  | null
  | RenderedComponent
  | RenderedFragment
  | RenderedNativeElement
  | RenderedPortal
  | RenderedText

function* portals(rendered: Rendered, includeHidden = false): Generator<RenderedPortal> {
  if (rendered?.kind === "portal") {
    yield rendered
    yield* portals(rendered.content, includeHidden)
  } else if (rendered?.kind === "component") {
    yield* portals(rendered.instance.output, includeHidden)
    if (includeHidden) {
      yield* portals(rendered.instance.hiddenContent, true)
    }
  } else if (rendered?.kind === "native" || rendered?.kind === "fragment") {
    for (const child of rendered.children) {
      yield* portals(child, includeHidden)
    }
  }
}

/** Removal also owns remote ranges retained by Suspense. */
function* portalNodes(rendered: Rendered): Generator<Node> {
  for (const { start, anchor, content } of portals(rendered, true)) {
    if (start !== null) {
      yield start
    }
    yield* nodes(content)
    if (anchor !== null) {
      yield anchor
    }
  }
}

type Cleanup = (action: VoidFunction) => void

function disposeRendered(rendered: Rendered, cleanup: Cleanup): void {
  if (rendered === null) {
    return
  }

  if (rendered.kind === "component") {
    rendered.instance.dispose(cleanup)
  } else if (rendered.kind === "portal") {
    disposeRendered(rendered.content, cleanup)
  } else if (rendered.kind === "native" || rendered.kind === "fragment") {
    for (const child of rendered.children) {
      disposeRendered(child, cleanup)
    }

    if (rendered.kind === "native") {
      const { dom } = rendered
      if (dom !== null) {
        cleanup(() => disposeProps(dom))
        remove(dom)
      }
    } else {
      remove(rendered.anchor)
    }
  } else {
    remove(rendered.dom)
  }
}

/** Run all ref and effect cleanup before returning the first uncaught user error. */
function disposeAll(trees: ReadonlyArray<Rendered>): { error: unknown } | undefined {
  let failure: { error: unknown } | undefined
  const cleanup: Cleanup = (action) => {
    try {
      action()
    } catch (error) {
      failure ??= { error }
    }
  }
  for (const tree of trees) {
    disposeRendered(tree, cleanup)
  }
  return failure
}

function unmount(rendered: Rendered): void {
  let selects: Set<HTMLSelectElement> | undefined
  for (const node of portalNodes(rendered)) {
    const select = optionSelect(node.parentNode, node)
    if (select !== null) {
      selects ??= new Set()
      selects.add(select)
    }
    remove(node)
  }
  const failure = disposeAll([rendered])
  for (const select of selects ?? []) {
    restoreSelectValue(select)
  }
  if (failure !== undefined) {
    throw failure.error
  }
}

export type {
  Cleanup,
  Rendered,
  RenderedComponent,
  RenderedFragment,
  RenderedNativeElement,
  RenderedText,
}
export { disposeAll, disposeRendered, portalNodes, portals, unmount }
