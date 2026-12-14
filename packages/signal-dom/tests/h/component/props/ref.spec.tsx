import { Signal } from "@owanturist/signal"
import { type Ref, mount, snapshot, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("attach", () => {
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
})

describe("replacement", () => {
  it("forwards a replaced callback through multiple ordinary component props", async () => {
    const log: Array<unknown> = []

    const first = (element: HTMLInputElement | null) => {
      log.push(["first", element])
    }
    const second = (element: HTMLInputElement | null) => {
      log.push(["second", element])
    }
    const selected = Signal({ ref: first })

    const Input = ({ ref }: { ref: Ref<HTMLInputElement> }) => <input aria-label="Name" ref={ref} />

    const Field = ({ ref }: { ref: Ref<HTMLInputElement> }) => <Input ref={ref} />

    const App = () => <Field ref={use(selected).ref} />

    const { act, unmount } = render(<App />)

    const element = screen.getByRole("textbox", { name: "Name" })

    expect(log).toStrictEqual([["first", element]])

    await act(() => selected.write({ ref: second }))

    expect(screen.getByRole("textbox", { name: "Name" })).toBe(element)
    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
      ["second", element],
    ])

    unmount()

    expect(log).toStrictEqual([
      ["first", element],
      ["first", null],
      ["second", element],
      ["second", null],
    ])
  })
})
