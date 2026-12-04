import { duringRender } from "./execution"
import { runWithMonitor } from "./monitor"
import type { ComponentRender, Props } from "./node"
import { runAsOwner } from "./owner"

interface Memo {
  readonly type: object
  readonly equal: (previous: Props, next: Props) => boolean
}

const memos = new WeakMap<object, Memo>()

function getMemo(component: object): Memo | undefined {
  return memos.get(component)
}

function shallowEqualProps(previous: Props, next: Props): boolean {
  const keys = Reflect.ownKeys(previous)

  return (
    keys.length === Reflect.ownKeys(next).length &&
    keys.every(
      (key) =>
        Object.hasOwn(next, key) && Object.is(Reflect.get(previous, key), Reflect.get(next, key)),
    )
  )
}

/**
 * Defines a component that can reuse its last committed output on a parent render.
 * Props, including children, are compared shallowly with Object.is by default.
 * A custom comparator receives the last rendered props and the next props.
 * It must be pure and synchronous, and cannot call hooks or use.
 * Define the wrapper outside rendering. Independent updates can still render it.
 */
function memo<TProps = Record<string, never>>(
  component: ComponentRender<TProps>,
  arePropsEqual?: (previous: Readonly<NoInfer<TProps>>, next: Readonly<NoInfer<TProps>>) => boolean,
): ComponentRender<TProps> {
  const wrapped: ComponentRender<TProps> = (props) => component(props)
  const inner = getMemo(component)
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: only renderer props for this wrapper reach its typed comparator
  const compare = arePropsEqual as Memo["equal"] | undefined
  const equal =
    compare === undefined
      ? shallowEqualProps
      : (previous: Props, next: Props) =>
          duringRender(() =>
            runAsOwner("memo-comparator", () =>
              runWithMonitor(null, () => compare(previous, next) === true),
            ),
          )

  memos.set(wrapped, {
    type: inner?.type ?? component,
    equal:
      inner === undefined
        ? equal
        : (previous, next) => equal(previous, next) || inner.equal(previous, next),
  })

  return wrapped
}

export { getMemo, memo, shallowEqualProps }
