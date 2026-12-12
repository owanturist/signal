import { Signal } from "@owanturist/signal"
// biome-ignore lint/performance/noNamespaceImport: Verify that the plugin recognizes namespace imports.
import * as dom from "@owanturist/signal-dom"
import {
  useRef as createRef,
  keyed,
  use,
  useEffect,
  useEvent,
  useMemo,
} from "@owanturist/signal-dom"
import type { JSX } from "@owanturist/signal-dom/jsx-runtime"

import { useCounter as counter, useMemo as customMemo, useCounter } from "./custom-hooks"

const rows = [1, 2, 3]
const source = Signal(1)
const action = () => undefined
const Row = ({ key }: { key: number }) => <p>{key}</p>

export const Unkeyed = () => {
  for (let index = 0; index < rows.length; index++) {
    const position = index
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: An effect registration repeats in a for loop.
    useEffect(() => (position > 0 ? action() : undefined), [position])
  }
  for (const item of rows) {
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: An event registration repeats in a for-of loop.
    useEvent(() => item)
  }
  for (const item of rows) {
    keyed(`index ${item}`, () => {
      useCounter()
      return item
    })
    keyed(
      `fixed
key`,
      () => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A fixed template key repeats on every iteration.
        useCounter()
        return item
      },
    )
    keyed(+1, () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A signed literal repeats on every iteration.
      useCounter()
      return item
    })
  }
  for (const item of rows) {
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: The alias refers to a custom hook named useMemo.
    customMemo()
    keyed(item, () => customMemo())
  }
  // biome-ignore lint/suspicious/noForIn: Verify that the plugin checks for-in loops.
  for (const item in rows) {
    if (Object.hasOwn(rows, item)) {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A custom alias repeats in a for-in loop.
      counter()
    }
  }
  let index = 0
  while (index < rows.length) {
    const value = index
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A memo registration repeats in a while loop.
    useMemo(() => value, [value])
    index++
  }
  do {
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A ref registration repeats in a do-while loop.
    createRef(index)
    index--
  } while (index > 0)
  // biome-ignore lint/complexity/noForEach: Verify that the plugin checks forEach callbacks.
  rows.forEach(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A custom hook repeats in a forEach callback.
    useCounter()
  })
  rows.map((item) => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A custom hook repeats in a map callback.
    useCounter()
    return item
  })
  for (const item of rows) {
    keyed("same", () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A literal key repeats on every iteration.
      useCounter()
      return item
    })
  }
  return rows.map((item) => (
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A component key prop does not give the element a keyed scope.
    <Row key={item} />
  ))
}

export const LiteralItems = () =>
  rows.map((item) =>
    keyed("same", () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Repeating the same literal collides even when the JSX has a key prop.
      return <Row key={item} />
    }),
  )

export const UnkeyedArray = () =>
  rows.flatMap((item) =>
    keyed(item, () => [
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: The key scopes the callback, but an array result leaves its JSX items unkeyed.
      <Row key={item} />,
    ]),
  )

export const Appended = () => {
  const items: Array<JSX.Element> = []
  for (const item of rows) {
    // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A JSX element is appended without a per-item keyed result.
    items.push(<Row key={item} />)
    keyed(item, () => {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: Prepending the element does not use the callback's result key.
      items.unshift(<Row key={item} />)
    })
  }
  return <>{items}</>
}

export const WholeList = () =>
  keyed("list", () => {
    for (const item of rows) {
      // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: A key around the whole loop does not key each registration.
      createRef(item)
    }
    return rows.map((item) =>
      item > 0 ? (
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: JSX is returned conditionally from the map.
        <Row key={item} />
      ) : null,
    )
  })

export const Allowed = () => {
  for (const item of rows) {
    use(source)
    keyed(item, () => {
      useEffect(action, [])
      useEvent(action)
      useMemo(() => 0, [])
      createRef(item)
      useCounter()
    })
  }
  for (let index = useCounter(); index < rows.length; index++) {
    use(source)
  }
  return rows.map((item) => dom.keyed(item, () => <Row key={0} />))
}

export const NestedScope = () =>
  rows.flatMap((item) => keyed(item, () => keyed("local", () => <Row key={0} />)))

export const RepeatedOuterKey = () =>
  rows.map((item) =>
    keyed("same", () =>
      keyed(item, () => {
        // biome-ignore lint/plugin/@owanturist/signal-dom/use-keyed-in-iteration: The outer literal key replaces the inner JSX key.
        return <Row key={item} />
      }),
    ),
  )

export const IndependentlyKeyedArray = () =>
  rows.flatMap((item) => keyed("same", () => [keyed(item, () => <Row key={item} />)]))
