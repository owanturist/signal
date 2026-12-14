import { Signal } from "@owanturist/signal"
import { keyed, use, useEffect, useRef } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("reorder", () => {
  it("keeps keyed identities separate from unkeyed positions during insertion and reorder", async () => {
    const log: Array<string> = []

    const Item = ({ label }: { label: string }) => {
      const initial = useRef(() => {
        log.push(`init:${label}`)

        return label
      })

      return <button type="button">{[label, ":", initial]}</button>
    }

    const children = Signal([
      <Item label="a" />,
      keyed("fixed", () => <Item label="fixed" />),
      <Item label="b" />,
    ])

    const App = () => <div>{use(children)}</div>

    const { act } = render(<App />)

    expect(screen.getAllByRole("button")).toHaveLength(3)
    expect(screen.getAllByRole("button")[0]).toHaveTextContent("a:a")
    expect(screen.getAllByRole("button")[1]).toHaveTextContent("fixed:fixed")
    expect(screen.getAllByRole("button")[2]).toHaveTextContent("b:b")
    expect(log).toStrictEqual(["init:a", "init:fixed", "init:b"])

    const first = screen.getByRole("button", { name: "a:a" })
    const fixed = screen.getByRole("button", { name: "fixed:fixed" })
    const second = screen.getByRole("button", { name: "b:b" })

    await act(() => {
      children.write([
        keyed("new", () => <Item label="new" />),
        <Item label="b" />,
        <Item label="a" />,
        keyed("fixed", () => <Item label="fixed" />),
      ])
    })

    expect(screen.getAllByRole("button")).toStrictEqual([
      screen.getByRole("button", { name: "new:new" }),
      first,
      second,
      fixed,
    ])
    expect(first).toHaveTextContent("b:a")
    expect(second).toHaveTextContent("a:b")
    expect(log).toStrictEqual(["init:a", "init:fixed", "init:b", "init:new"])
  })
})

describe("removal", () => {
  it("removes keyed instances independently and keeps the first surviving unkeyed position", async () => {
    const log: Array<string> = []

    const Item = ({ label }: { label: string }) => {
      const initial = useRef(label)

      useEffect(() => {
        log.push(`start:${initial}`)

        return () => {
          log.push(`stop:${initial}`)
        }
      }, [])

      return <button type="button">{[label, ":", initial]}</button>
    }

    const children = Signal([
      <Item label="a" />,
      keyed("fixed", () => <Item label="fixed" />),
      <Item label="b" />,
    ])

    const App = () => <div>{use(children)}</div>

    const { act } = render(<App />)

    expect(screen.getAllByRole("button")).toHaveLength(3)
    expect(screen.getAllByRole("button")[0]).toHaveTextContent("a:a")
    expect(screen.getAllByRole("button")[1]).toHaveTextContent("fixed:fixed")
    expect(screen.getAllByRole("button")[2]).toHaveTextContent("b:b")
    expect(log).toStrictEqual(["start:a", "start:fixed", "start:b"])

    const first = screen.getByRole("button", { name: "a:a" })
    const fixed = screen.getByRole("button", { name: "fixed:fixed" })
    const second = screen.getByRole("button", { name: "b:b" })

    await act(() => {
      children.write([keyed("fixed", () => <Item label="fixed" />), <Item label="b" />])
    })

    expect(screen.getAllByRole("button")).toStrictEqual([fixed, first])
    expect(first).toHaveTextContent("b:a")
    expect(second).not.toBeInTheDocument()
    expect(log).toStrictEqual(["start:a", "start:fixed", "start:b", "stop:b"])

    await act(() => {
      children.write([<Item label="b" />])
    })

    expect(screen.getAllByRole("button")).toStrictEqual([first])
    expect(first).toHaveTextContent("b:a")
    expect(fixed).not.toBeInTheDocument()
    expect(log).toStrictEqual(["start:a", "start:fixed", "start:b", "stop:b", "stop:fixed"])
  })
})
