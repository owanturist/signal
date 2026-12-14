// @vitest-environment node

import { Signal } from "@owanturist/signal"
import { type Node, act, mount, snapshot, use, useRef } from "@owanturist/signal-dom"

describe("construction", () => {
  it("preserves spread values without executing the component", () => {
    const log: Array<unknown> = []

    const model = { value: 1 }
    const props = { title: "title", model, enabled: false }

    const Content = (values: typeof props) => {
      log.push(values)

      return values.title
    }

    const node = <Content {...props} />

    expect(node.props).toStrictEqual(props)
    expect(node.props.model).toBe(model)
    expect(log).toStrictEqual([])
  })
})

describe("children", () => {
  it("passes JSX children through the component props", () => {
    const log: Array<Node> = []

    const Content = ({ children }: { children?: Node }) => {
      log.push(children)

      return children
    }

    const first = <span>first</span>
    const second = <span>second</span>

    const root = mount(
      <Content>
        {first}
        {second}
      </Content>,
    )

    expect(snapshot(root)).toStrictEqual([
      { tag: "span", props: {}, children: ["first"] },
      { tag: "span", props: {}, children: ["second"] },
    ])
    expect(log).toStrictEqual([[first, second]])

    root.unmount()
  })
})

describe("public-types", () => {
  it("checks component props while allowing primitive and array component outputs", () => {
    const Numeric = ({ value }: { value: number }) => value

    const Pair = () => [<Numeric value={1} />, <Numeric value={2} />]

    const root = mount(<Pair />)

    expect(snapshot(root)).toStrictEqual(["1", "2"])

    const wrong = (
      <Numeric
        // @ts-expect-error component props remain checked
        value="one"
      />
    )
    const missing = (
      // @ts-expect-error required component props cannot be omitted
      <Numeric />
    )

    expect(wrong.kind).toBe("component")
    expect(missing.kind).toBe("component")

    root.unmount()
  })
})

describe("identity", () => {
  it.each(["explicit", "spread", "before spread", "after spread"] as const)(
    "treats key as an ordinary prop and retains state: %s",
    async (mode) => {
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

      await act(root, () => {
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
})
