import { Signal } from "@owanturist/signal"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

describe("update", () => {
  it("patches attributes using their namespaces", async () => {
    const color = Signal("red")
    const href = Signal("#first")

    const { act, unmount } = render(
      <svg>
        <circle aria-label="Circle" fill={color} />
        <use aria-label="Reference" {...{ "xlink:href": href }} />
      </svg>,
    )

    expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("red")
    expect(
      screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
    ).toBe("#first")

    await act(() => {
      color.write("blue")
      href.write("#second")
    })

    expect(screen.getByLabelText("Circle").getAttribute("fill")).toBe("blue")
    expect(
      screen.getByLabelText("Reference").getAttributeNS("http://www.w3.org/1999/xlink", "href"),
    ).toBe("#second")

    unmount()
  })
})

describe("unmount", () => {
  it("removes the namespaced attribute when its value becomes undefined", async () => {
    const href = Signal<string | undefined>("#shape")

    const App = () => (
      <svg>
        <use aria-label="Reference" xlink:href={href} />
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
