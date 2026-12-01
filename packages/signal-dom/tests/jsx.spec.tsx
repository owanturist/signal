import { Signal } from "@owanturist/signal"
import { Fragment, act, keyed, mount, snapshot, use, useRef } from "@owanturist/signal-dom"
import { jsxDEV } from "@owanturist/signal-dom/jsx-dev-runtime"
import { jsx, jsxs } from "@owanturist/signal-dom/jsx-runtime"

it.each(["explicit", "spread", "before spread", "after spread"] as const)(
  "passes key as an ordinary component prop without changing identity: %s",
  (mode) => {
    const log: Array<{ value: string }> = []

    const first = { value: "first" }
    const second = { value: "second" }
    const value = Signal(first)

    const Item = ({ key }: { key: { value: string } }) => {
      log.push(key)

      const initial = useRef(key)

      return (
        <div>
          {key.value}:{initial.value}
        </div>
      )
    }

    const App = () => {
      const key = use(value)
      const props = {}

      switch (mode) {
        case "explicit":
          return <Item key={key} />
        case "spread":
          return <Item {...{ key }} />
        case "before spread":
          return <Item key={key} {...props} />
        case "after spread":
          return <Item {...props} key={key} />
      }
    }

    const root = mount(<App />)

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["first", ":", "first"],
    })
    expect(log).toStrictEqual([first])
    expect(log[0]).toBe(first)

    act(root, () => {
      value.write(second)
    })

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: {},
      children: ["second", ":", "first"],
    })
    expect(log).toStrictEqual([first, second])
    expect(log[1]).toBe(second)

    root.unmount()
  },
)

it("keys JSX nodes without passing identity through component or host props", () => {
  const log: Array<{ label: string }> = []

  const Item = (props: { label: string }) => {
    log.push(props)

    return keyed("host", () => <span>{props.label}</span>)
  }

  const node = keyed("component", () => <Item label="item" />)

  expect(node.key).toBe("component")
  expect(log).toStrictEqual([])

  const root = mount(node)

  expect(snapshot(root)).toStrictEqual({ tag: "span", props: {}, children: ["item"] })
  expect(log).toStrictEqual([{ label: "item" }])

  root.unmount()
})

it("preserves spread props and multiple JSX children", () => {
  const props = { class: "field" }
  const node = (
    <div {...props}>
      <span>one</span>
      <span>two</span>
    </div>
  )

  expect(node).toMatchObject({
    kind: "host",
    key: undefined,
    props: { class: "field" },
    children: [
      { kind: "host", tag: "span", children: ["one"] },
      { kind: "host", tag: "span", children: ["two"] },
    ],
  })
  expect(node).not.toHaveProperty("props.key")
  expect(node).not.toHaveProperty("props.children")
})

it("supports the production and development JSX runtime entry points", () => {
  const root = mount(
    jsxs(Fragment, {
      children: [
        jsx("span", { children: "one" }),
        jsxDEV("span", { children: "two" }, undefined, false, {}, undefined),
      ],
    }),
  )

  expect(snapshot(root)).toStrictEqual([
    { tag: "span", props: {}, children: ["one"] },
    { tag: "span", props: {}, children: ["two"] },
  ])

  root.unmount()
})

it("checks component props while allowing primitive and array component outputs", () => {
  const Numeric = ({ value }: { value: number }) => value

  const Pair = () => [<Numeric value={1} />, <Numeric value={2} />]

  const root = mount(<Pair />)

  expect(snapshot(root)).toStrictEqual(["1", "2"])

  // @ts-expect-error component props remain checked
  const wrong = <Numeric value="one" />
  // @ts-expect-error required component props cannot be omitted
  const missing = <Numeric />

  expect(wrong.kind).toBe("component")
  expect(missing.kind).toBe("component")

  root.unmount()
})

it("passes ref to custom components as an ordinary prop", () => {
  const log: Array<number> = []

  const Content = ({ ref }: { ref: number }) => {
    log.push(ref)

    return <p>{ref}</p>
  }

  const root = mount(<Content ref={42} />)

  expect(snapshot(root)).toStrictEqual({ tag: "p", props: {}, children: ["42"] })
  expect(log).toStrictEqual([42])

  root.unmount()
})
