import { Signal } from "@owanturist/signal"

import {
  type Child,
  button,
  component,
  div,
  key,
  mount,
  read,
  span,
  useEffect,
  useRef,
} from "../src"

import { click, text } from "./helpers"

const Counter = component((label: string) => {
  const count = useRef(() => Signal(0), "count")

  return button({ onClick: () => count.write((value) => value + 1) }, [label, ":", read(count)])
})

it("takes any arguments, or none", () => {
  const Empty = component(() => span({}, ["empty"]))

  const Sum = component((left: number, right: number, label?: string) =>
    span({}, [" ", label ?? "sum", ":", left + right]),
  )

  const Card = component((title: string, children: ReadonlyArray<Child>) =>
    div({}, [span({}, [title]), ...children]),
  )

  const root = mount(Card("title ", [Empty(), Sum(1, 2), Sum(3, 4, "total")]))

  expect(text(root)).toBe("title empty sum:3 total:7")

  // a component takes exactly the parameters of its render function
  expectTypeOf(Empty).parameters.toEqualTypeOf<[]>()
  expectTypeOf(Sum).parameters.toEqualTypeOf<[left: number, right: number, label?: string]>()
  expectTypeOf(Card).parameters.toEqualTypeOf<[title: string, children: ReadonlyArray<Child>]>()
})

it("renders children passed to a component only when it includes them in its output", () => {
  const log: Array<string> = []

  const isOpen = Signal(false)
  const tick = Signal(0)

  const Content = component(() => {
    log.push("render")

    const label = useRef(() => {
      log.push("init")

      return "child"
    }, "label")

    useEffect(
      () => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      },
      [],
      "effect",
    )

    return span({}, [label])
  })

  const Conditional = component((open: boolean, children: ReadonlyArray<Child>) =>
    open ? div({}, children) : null,
  )

  const App = component(() => {
    read(tick)

    return Conditional(read(isOpen), [Content()])
  })

  const root = mount(App())

  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  // creating child nodes again while hidden still does not render or initialize them
  tick.write(1)
  root.flush()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual([])

  isOpen.write(true)
  root.flush()
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start"])

  isOpen.write(false)
  root.flush()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop"])

  isOpen.write(true)
  root.flush()
  expect(text(root)).toBe("child")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start"])

  root.unmount()
  expect(text(root)).toBe("")
  expect(log).toStrictEqual(["render", "init", "start", "stop", "render", "init", "start", "stop"])
})

it("keeps a child's state when the parent re-renders", () => {
  const label = Signal("a")

  const App = component(() => div({}, [Counter(read(label))]))

  const root = mount(App())

  expect(text(root)).toBe("a:0")

  click(root, "a:0")
  root.flush()
  expect(text(root)).toBe("a:1")

  label.write("b")
  root.flush()
  expect(text(root)).toBe("b:1")
})

it("keeps unkeyed children's state at their index within the same type", () => {
  const labels = Signal(["a", "b"])

  const App = component(() =>
    div(
      {},
      read(labels).map((label) => Counter(label)),
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  expect(text(root)).toBe("a:0b:1")

  labels.write(["b", "a"])
  root.flush()
  expect(text(root)).toBe("b:0a:1")

  // removing the first item keeps the first instance and drops the second
  labels.write(["a"])
  root.flush()
  expect(text(root)).toBe("a:0")

  // adding a second item creates a fresh instance at the second index
  labels.write(["a", "b"])
  root.flush()
  expect(text(root)).toBe("a:0b:0")

  root.unmount()
})

it("keeps unkeyed children of different types when their array positions change", () => {
  const isReversed = Signal(false)

  const OtherCounter = component((label: string) => Counter(label))

  const App = component(() =>
    div(
      {},
      read(isReversed)
        ? [OtherCounter("other"), "|", Counter("count")]
        : [Counter("count"), "|", OtherCounter("other")],
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("count:0|other:0")

  click(root, "count:0")
  root.flush()
  expect(text(root)).toBe("count:1|other:0")

  click(root, "other:0")
  root.flush()
  expect(text(root)).toBe("count:1|other:1")

  click(root, "other:1")
  root.flush()
  expect(text(root)).toBe("count:1|other:2")

  isReversed.write(true)
  root.flush()
  expect(text(root)).toBe("other:2|count:1")

  isReversed.write(false)
  root.flush()
  expect(text(root)).toBe("count:1|other:2")

  root.unmount()
})

it("keeps keyed children's state when they reorder", () => {
  const labels = Signal(["a", "b"])

  const App = component(() =>
    div(
      {},
      read(labels).map((label) => key(label, () => Counter(label))),
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  expect(text(root)).toBe("a:0b:1")

  labels.write(["b", "a"])
  root.flush()
  expect(text(root)).toBe("b:1a:0")
})

it("keeps the components inside keyed host nodes when they reorder", () => {
  const labels = Signal(["a", "b"])

  const App = component(() =>
    div(
      {},
      read(labels).map((label) => key(label, () => div({}, [Counter(label)]))),
    ),
  )

  const root = mount(App())

  expect(text(root)).toBe("a:0b:0")

  click(root, "b:0")
  root.flush()
  expect(text(root)).toBe("a:0b:1")

  labels.write(["b", "a"])
  root.flush()
  expect(text(root)).toBe("b:1a:0")
})

it("remounts a child when its key changes", () => {
  const id = Signal(1)
  const onUnmount = vi.fn()

  const Child = component(() => {
    useEffect(() => onUnmount, [], "effect")

    return Counter("count")
  })

  const App = component(() => div({}, [key(read(id), () => Child())]))

  const root = mount(App())

  expect(text(root)).toBe("count:0")
  expect(onUnmount).not.toHaveBeenCalled()

  click(root, "count:0")
  root.flush()
  expect(text(root)).toBe("count:1")
  expect(onUnmount).not.toHaveBeenCalled()

  id.write(2)
  root.flush()
  expect(text(root)).toBe("count:0")
  expect(onUnmount).toHaveBeenCalledOnce()
})

it("disposes a child's effects when its branch stops rendering", () => {
  const isOpen = Signal(true)
  const onUnmount = vi.fn()

  const Child = component(() => {
    useEffect(() => onUnmount, [], "effect")

    return div({}, ["child"])
  })

  const App = component(() => div({}, [read(isOpen) && Child()]))

  const root = mount(App())

  expect(text(root)).toBe("child")
  expect(onUnmount).not.toHaveBeenCalled()

  isOpen.write(false)
  root.flush()
  expect(text(root)).toBe("")
  expect(onUnmount).toHaveBeenCalledOnce()
})

it("re-renders a child on its own signals without the parent", () => {
  const count = Signal(0)
  const onParentRender = vi.fn()

  const Child = component(() => div({}, [read(count)]))

  const App = component(() => {
    onParentRender()

    return div({}, [Child()])
  })

  const root = mount(App())

  expect(text(root)).toBe("0")
  expect(onParentRender).toHaveBeenCalledOnce()

  count.write(1)
  root.flush()
  expect(text(root)).toBe("1")
  expect(onParentRender).toHaveBeenCalledOnce()
})

it("renders a child once when the parent and the child read the same signal", () => {
  const count = Signal(0)
  const onChildRender = vi.fn()

  const Child = component(() => {
    onChildRender()

    return span({}, [read(count)])
  })

  const App = component(() => div({}, [read(count), ":", Child()]))

  const root = mount(App())

  expect(text(root)).toBe("0:0")
  expect(onChildRender).toHaveBeenCalledOnce()

  count.write(1)
  root.flush()
  expect(text(root)).toBe("1:1")
  expect(onChildRender).toHaveBeenCalledTimes(2)
})
