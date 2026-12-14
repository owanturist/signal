import { Signal } from "@owanturist/signal"
import { type Bindable, type NativeElementAttributes, h, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

const INVALID_REF_PROP_ERROR = new TypeError(
  'The "ref" prop must be a writable signal or a callback.',
)
const INNER_HTML_PROP_ERROR = new Error('Use child nodes instead of the "innerHTML" property.')
const OUTER_HTML_PROP_ERROR = new Error('Use child nodes instead of the "outerHTML" property.')
const TEXT_CONTENT_PROP_ERROR = new Error('Use child nodes instead of the "textContent" property.')

declare module "@owanturist/signal-dom" {
  interface IntrinsicElements {
    "my-field": NativeElementAttributes<HTMLElement> & {
      readonly ready?: Bindable<boolean | undefined>
    }
  }
}

describe("initial", () => {
  it("preserves false and token values for enumerated HTML attributes", () => {
    render(
      <section
        aria-label="Editor"
        contentEditable={false}
        draggable="false"
        spellCheck={false}
        translate="no"
      />,
    )

    const element = screen.getByRole("region", { name: "Editor" })

    expect(element).toHaveAttribute("contenteditable", "false")
    expect(element).toHaveAttribute("draggable", "false")
    expect(element).toHaveAttribute("spellcheck", "false")
    expect(element).toHaveAttribute("translate", "no")
  })

  it("supports for and htmlFor while keeping custom attributes on custom elements", () => {
    const { unmount } = render(
      <div>
        <label htmlFor="name">name</label>
        <input id="name" />
        <label for="native">native</label>
        <input id="native" />
        <my-field role="group" aria-label="Custom field" data-value={0} ready={true} />
      </div>,
    )

    expect(screen.getByText<HTMLLabelElement>("name").htmlFor).toBe("name")
    expect(screen.getByText<HTMLLabelElement>("native").htmlFor).toBe("native")
    expect(screen.getByRole("group", { name: "Custom field" }).getAttribute("data-value")).toBe("0")
    expect(screen.getByRole("group", { name: "Custom field" }).hasAttribute("ready")).toBe(true)

    expect(screen.getByLabelText("name")).toHaveAttribute("id", "name")
    expect(screen.getByLabelText("native")).toHaveAttribute("id", "native")

    unmount()
  })
})

describe("update", () => {
  it("updates className and aria/data strings on the retained element", async () => {
    const active = Signal(true)

    const App = () => (
      <button
        type="button"
        {...(use(active)
          ? { className: "primary", "aria-hidden": false, "data-ready": true }
          : { className: "secondary", "aria-hidden": true, "data-ready": false })}
      >
        send
      </button>
    )

    const { act } = render(<App />)
    const element = screen.getByRole("button", { name: "send" })

    expect(element.className).toBe("primary")
    expect(element.getAttribute("aria-hidden")).toBe("false")
    expect(element.getAttribute("data-ready")).toBe("true")

    await act(() => {
      active.write(false)
    })

    expect(screen.getByRole("button", { hidden: true })).toBe(element)
    expect(element.className).toBe("secondary")
    expect(element.getAttribute("aria-hidden")).toBe("true")
    expect(element.getAttribute("data-ready")).toBe("false")
  })
})

describe("removal", () => {
  it("removes omitted attributes and resets reflected properties on the retained element", async () => {
    const active = Signal(true)

    const App = () => (
      <button
        type="button"
        {...(use(active)
          ? {
              id: "send",
              title: "send",
              disabled: true,
            }
          : {})}
      >
        send
      </button>
    )

    const { act, unmount } = render(<App />)

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).outerHTML).toBe(
      '<button type="button" id="send" title="send" disabled="">send</button>',
    )
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).disabled).toBe(true)

    const element = screen.getByRole<HTMLButtonElement>("button", { name: "send" })

    await act(() => {
      active.write(false)
    })

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" })).toBe(element)
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).hasAttribute("id")).toBe(
      false,
    )
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "send" }).hasAttribute("title"),
    ).toBe(false)
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "send" }).disabled).toBe(false)

    unmount()
  })
})

describe("input-contract", () => {
  it.each([
    ["innerHTML", INNER_HTML_PROP_ERROR],
    ["outerHTML", OUTER_HTML_PROP_ERROR],
    ["textContent", TEXT_CONTENT_PROP_ERROR],
  ])("rejects %s so props cannot bypass child ownership", (property, error) => {
    expect(() => render(h("div", { [property]: "replacement" }))).toThrow(error)
  })

  it.each([false, 1, "ref", {}])("rejects an invalid native ref: %s", (ref) => {
    expect(() =>
      render(
        h(
          // @ts-expect-error invalid refs exercise the guard for untyped callers
          "div",
          { ref },
        ),
      ),
    ).toThrow(INVALID_REF_PROP_ERROR)
  })
})
