import { Signal } from "@owanturist/signal"
import { type CSSProperties, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

describe("update", () => {
  it("replaces style objects and CSS text while clearing obsolete properties", async () => {
    const style = Signal<CSSProperties | string>({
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

    await act(() => {
      style.write({ width: 0, "--color": "green" })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("0px")
    expect(screen.getByRole("region", { name: "Preview" }).style.opacity).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.backgroundColor).toBe("")
    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--color")).toBe(
      "green",
    )

    await act(() => {
      style.write("color: purple;")
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("purple")
    expect(screen.getByRole("region", { name: "Preview" }).style.width).toBe("")

    await act(() => {
      style.write({ height: 10 })
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")
    expect(screen.getByRole("region", { name: "Preview" }).style.color).toBe("")

    unmount()
  })
})

describe("removal", () => {
  it("clears styles when the style value becomes undefined", async () => {
    const style = Signal<{ height: number } | undefined>({ height: 10 })

    const App = () => <section aria-label="Preview" style={use(style)} />

    const { act } = render(<App />)

    expect(screen.getByRole("region", { name: "Preview" }).style.height).toBe("10px")

    await act(() => {
      style.write(undefined)
    })

    expect(screen.getByRole("region", { name: "Preview" }).style.cssText).toBe("")
  })
})

describe("input-contract", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    {
      name: "fontSizeAdjust",
      style: { fontSizeAdjust: 0.5 },
      property: "font-size-adjust",
      expected: "0.5",
    },
    { name: "lineClamp", style: { lineClamp: 2 }, property: "line-clamp", expected: "2" },
  ])("keeps numeric $name values unitless", ({ style, property, expected }) => {
    render(<div role="status" aria-label="Preview" style={style} />)

    const element = screen.getByRole("status", { name: "Preview" })

    expect(getComputedStyle(element).getPropertyValue(property)).toBe(expected)
  })

  it.each([
    {
      name: "WebkitLineClamp",
      style: { WebkitLineClamp: 2 },
      property: "-webkit-line-clamp",
      expected: "2",
    },
    {
      name: "WebkitFlexGrow",
      style: { WebkitFlexGrow: 2 },
      property: "-webkit-flex-grow",
      expected: "2",
    },
  ])(
    "passes unitless numeric $name values to the native setter",
    ({ style, property, expected }) => {
      // Happy DOM discards these prefixed declarations from inline and computed styles.
      const setter = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty")

      render(<div style={style} />)

      expect(setter).toHaveBeenCalledExactlyOnceWith(property, expected)
    },
  )

  it("converts vendor prefixes using CSS property names", () => {
    // Happy DOM discards these prefixed declarations from inline and computed styles.
    const setter = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty")

    render(
      <div
        role="status"
        aria-label="Preview"
        style={{ WebkitTransform: "scale(2)", msTransform: "scale(3)" }}
      />,
    )

    expect(screen.getByRole("status", { name: "Preview" })).toBeInTheDocument()
    expect(setter.mock.calls).toStrictEqual([
      ["-webkit-transform", "scale(2)"],
      ["-ms-transform", "scale(3)"],
    ])
  })

  it("clears individual style values set to undefined", async () => {
    const style = Signal<CSSProperties>({ width: 20, "--accent": "red" })

    const App = () => <div role="status" aria-label="Preview" style={use(style)} />

    const { act } = render(<App />)

    const element = screen.getByRole("status", { name: "Preview" })

    expect(element.style.width).toBe("20px")
    expect(element.style.getPropertyValue("--accent")).toBe("red")

    await act(() => style.write({ width: undefined, "--accent": undefined }))

    expect(element.style.width).toBe("")
    expect(element.style.getPropertyValue("--accent")).toBe("")
  })

  it("serializes raw numeric custom properties and updates SVG styles", async () => {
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

    await act(() => count.write(3))

    expect(screen.getByRole("region", { name: "Preview" }).style.getPropertyValue("--count")).toBe(
      "3",
    )
    expect(screen.getByRole("img", { name: "Shape" }).style.opacity).toBe("0.3")
    expect(screen.getByRole("img", { name: "Shape" }).style.getPropertyValue("--count")).toBe("3")
  })
})
