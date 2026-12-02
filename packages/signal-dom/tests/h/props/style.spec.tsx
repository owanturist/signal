import { Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("update", () => {
  it("replaces style objects and CSS text while clearing obsolete properties", () => {
    const style = Signal<unknown>({
      width: 20,
      opacity: 0.5,
      backgroundColor: "red",
      "--color": "blue",
    })

    const App = () => <section aria-label="Preview" style={use(style)} />

    const { act, unmount } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("20px")
    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("0.5")
    expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("red")
    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
      "blue",
    )

    act(() => {
      style.write({ width: 0, "--color": "green" })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("0px")
    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
      "green",
    )

    act(() => {
      style.write("color: purple;")
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("purple")
    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

    act(() => {
      style.write({ height: 10 })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")
    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")

    unmount()
  })
})

describe("removal", () => {
  it("clears styles when the style value becomes null", () => {
    const style = Signal<{ height: number } | null>({ height: 10 })

    const App = () => <section aria-label="Preview" style={use(style)} />

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")

    act(() => {
      style.write(null)
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.cssText).toBe("")
  })
})

describe("input-contract", () => {
  it("converts vendor prefixes using CSS property names", () => {
    const log: Array<unknown> = []

    const apply = CSSStyleDeclaration.prototype.setProperty
    // Happy DOM does not retain these vendor declarations; inspect the native setter inputs.
    vi.spyOn(CSSStyleDeclaration.prototype, "setProperty").mockImplementation(function (
      this: CSSStyleDeclaration,
      name,
      value,
      priority,
    ) {
      log.push([name, value])
      apply.call(this, name, value, priority)
    })

    render(
      <div
        role="status"
        aria-label="Preview"
        style={{ WebkitTransform: "scale(2)", msTransform: "scale(3)" }}
      />,
    )

    expect(screen.getByRole("status", { name: "Preview" })).toBeInTheDocument()
    expect(log).toStrictEqual([
      ["-webkit-transform", "scale(2)"],
      ["-ms-transform", "scale(3)"],
    ])
  })

  it.each([null, undefined, false, true])("clears individual style values set to %s", (empty) => {
    const style = Signal<unknown>({ width: 20, "--accent": "red" })

    const App = () => <div role="status" aria-label="Preview" style={use(style)} />

    const { act } = render(<App />)

    const element = screen.getByRole("status", { name: "Preview" })

    expect(element.style.width).toBe("20px")
    expect(element.style.getPropertyValue("--accent")).toBe("red")

    act(() => style.write({ width: empty, "--accent": empty }))

    expect(element.style.width).toBe("")
    expect(element.style.getPropertyValue("--accent")).toBe("")
  })

  it("serializes raw numeric custom properties and updates SVG styles", () => {
    const count = Signal(2)

    const App = () => (
      <>
        <section aria-label="Preview" style={{ "--count": use(count) }} />
        <svg
          role="img"
          aria-label="Shape"
          style={{ opacity: use(count) / 10, "--count": use(count) }}
        />
      </>
    )

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--count")).toBe(
      "2",
    )
    expect(screen.getByRole("img", { name: "Shape" }).style.opacity).toBe("0.2")
    expect(screen.getByRole("img", { name: "Shape" }).style.getPropertyValue("--count")).toBe("2")

    act(() => count.write(3))

    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--count")).toBe(
      "3",
    )
    expect(screen.getByRole("img", { name: "Shape" }).style.opacity).toBe("0.3")
    expect(screen.getByRole("img", { name: "Shape" }).style.getPropertyValue("--count")).toBe("3")
  })
})
