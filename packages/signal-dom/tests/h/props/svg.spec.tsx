import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("initial", () => {
  it("creates SVG descendants and HTML inside foreignObject", () => {
    const App = () => (
      <svg role="img" aria-label="Shapes" viewBox="0 0 10 10">
        <circle aria-label="Circle" cx={5} cy={5} r={4} fill="red" />
        <use aria-label="Reference" {...{ "xlink:href": "#shape" }} />
        <foreignObject>
          <div>html</div>
        </foreignObject>
      </svg>
    )

    const { unmount } = render(<App />)

    expect(screen.getByRole("img", { name: "Shapes" }).namespaceURI).toBe(
      "http://www.w3.org/2000/svg",
    )
    expect(screen.getByRole("img", { name: "Shapes" }).getAttribute("viewBox")).toBe("0 0 10 10")
    expect(screen.getByLabelText("Circle").namespaceURI).toBe("http://www.w3.org/2000/svg")
    expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("red")
    expect(
      screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
    ).toBe("#shape")
    expect(screen.getByText("html").namespaceURI).toBe("http://www.w3.org/1999/xhtml")

    unmount()
  })
})

describe("update", () => {
  it("updates SVG attributes during a component render", async () => {
    const color = Signal("red")

    const App = () => (
      <svg>
        <circle aria-label="Circle" fill={use(color)} />
      </svg>
    )

    const { act } = render(<App />)

    expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("red")

    await act(() => {
      color.write("blue")
    })

    expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("blue")
  })
})

describe("removal", () => {
  it("removes the namespaced attribute when its value becomes undefined", async () => {
    const href = Signal<string | undefined>("#shape")

    const App = () => (
      <svg>
        <use aria-label="Reference" xlink:href={use(href)} />
      </svg>
    )

    const { act } = render(<App />)

    expect(
      screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
    ).toBe("#shape")

    await act(() => href.write(undefined))

    expect(
      screen.getByLabelText("Reference").hasAttributeNS("http://www.w3.org/1999/xlink", "href"),
    ).toBe(false)
  })
})
