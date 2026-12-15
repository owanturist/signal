import { Signal } from "@owanturist/signal"
import {
  type ElementProps,
  Portal,
  h,
  mount,
  snapshot,
  use,
  useEffect,
} from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { render } from "../../helpers"

const INVALID_UNSAFE_HTML_PROP_ERROR = new TypeError(
  'The "unsafeHTML" prop must be a string, null, or undefined.',
)

describe("initial", () => {
  it("parses markup and skips JSX children", () => {
    const Child = vi.fn(() => <p>Managed</p>)
    const html = "<p><em>Published &amp; ready</em></p>"
    render(
      <section aria-label="Preview" unsafeHTML={html}>
        <Child />
      </section>,
    )

    const preview = screen.getByRole("region", { name: "Preview" })
    expect(screen.getByText("Published & ready", { selector: "em" })).toBeInTheDocument()
    expect(preview).not.toHaveAttribute("unsafehtml")
    expect(Child).not.toHaveBeenCalled()
  })

  it("parses table markup in the host context and SVG markup in the SVG namespace", () => {
    const { container } = render(
      <>
        <table unsafeHTML="<tr><td>Published</td></tr>" />
        <svg unsafeHTML="<circle cx='8'></circle>" />
      </>,
    )

    expect(container.querySelector("table > tbody > tr > td")).toHaveTextContent("Published")
    expect(container.querySelector("svg > circle")).toHaveProperty(
      "namespaceURI",
      "http://www.w3.org/2000/svg",
    )
  })
})

describe("update", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("assigns changed markup directly to the host and skips equal strings", async () => {
    const html = Signal("<p>Published</p>")
    const App = ({ title }: { title: string }) => (
      <section aria-label="Preview" title={title} unsafeHTML={use(html)} />
    )
    const { act, rerender, unmount } = render(<App title="Draft" />)

    const preview = screen.getByRole("region", { name: "Preview" })
    const published = screen.getByText("Published")
    const setHTML = vi.spyOn(preview, "innerHTML", "set")
    await rerender(<App title="Revision" />)

    expect(preview).toHaveAttribute("title", "Revision")
    expect(screen.getByText("Published")).toBe(published)
    expect(setHTML).not.toHaveBeenCalled()
    await act(() => html.write("<p>Updated</p>"))

    expect(setHTML).toHaveBeenCalledExactlyOnceWith("<p>Updated</p>")
    expect(published).not.toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Preview" })).toBe(preview)
    expect(preview).toHaveTextContent("Updated")
    unmount()

    expect(preview).not.toBeInTheDocument()
  })

  it("sets the controlled select value after replacing raw option nodes", async () => {
    const { rerender } = render(<select value="b" unsafeHTML="<option value='a'>A</option>" />)

    const select = screen.getByRole("combobox")
    expect(select).toHaveProperty("selectedIndex", -1)
    await rerender(<select value="b" unsafeHTML="<option value='b'>B</option>" />)

    expect(select).toHaveValue("b")
    expect(screen.queryByRole("option", { name: "A" })).not.toBeInTheDocument()
  })

  it("keeps raw HTML ahead of a portal from another root", async () => {
    const { rerender } = render(<aside unsafeHTML="<p>Published</p>" />)
    const target = screen.getByRole("complementary")
    render(
      <Portal target={target}>
        <p>Portaled</p>
      </Portal>,
    )

    const portaled = screen.getByText("Portaled")
    expect(target).toHaveTextContent("PublishedPortaled")
    await rerender(<aside unsafeHTML="<p>Updated</p>" />)

    expect(target).toHaveTextContent("UpdatedPortaled")
    expect(screen.queryByText("Published")).not.toBeInTheDocument()
    expect(screen.getByText("Portaled")).toBe(portaled)
    await rerender(<aside>Managed</aside>)

    expect(target).toHaveTextContent("ManagedPortaled")
    expect(screen.queryByText("Updated")).not.toBeInTheDocument()
    expect(screen.getByText("Portaled")).toBe(portaled)
  })
})

describe("ownership-transition", () => {
  it("cleans up managed effects, refs and listeners, then mounts a fresh child", async () => {
    const log: Array<string> = []
    const onClick = vi.fn()
    const user = userEvent.setup()
    const ref = (element: HTMLButtonElement | null) => {
      log.push(element === null ? "ref cleared" : "ref attached")
    }
    const Child = () => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])

      return (
        <button type="button" ref={ref} onClick={onClick}>
          Managed
        </button>
      )
    }
    const { rerender } = render(
      <section aria-label="Preview">
        <Child />
      </section>,
    )

    const preview = screen.getByRole("region", { name: "Preview" })
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Managed" })
    expect(log).toStrictEqual(["ref attached", "start"])
    await user.click(button)

    expect(onClick).toHaveBeenCalledTimes(1)
    await rerender(
      <section aria-label="Preview" unsafeHTML="<em>Published</em>">
        <Child />
      </section>,
    )

    expect(preview).toHaveTextContent("Published")
    expect(button).not.toBeInTheDocument()
    expect(log).toStrictEqual(["ref attached", "start", "ref cleared", "stop"])
    // Dispatch on the detached node to check that the listener was removed.
    button.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    await rerender(
      <section aria-label="Preview" unsafeHTML="">
        <Child />
      </section>,
    )

    expect(preview).toBeEmptyDOMElement()
    expect(log).toStrictEqual(["ref attached", "start", "ref cleared", "stop"])
    await rerender(
      <section aria-label="Preview" unsafeHTML={null}>
        <Child />
      </section>,
    )

    expect(screen.getByRole("region", { name: "Preview" })).toBe(preview)
    expect(screen.getByRole("button", { name: "Managed" })).not.toBe(button)
    expect(log).toStrictEqual([
      "ref attached",
      "start",
      "ref cleared",
      "stop",
      "ref attached",
      "start",
    ])
  })

  it("restores managed template content when unsafeHTML is explicitly undefined", async () => {
    const { rerender } = render(
      <template data-testid="preview-template" unsafeHTML="<strong>Published</strong>" />,
    )

    const template = screen.getByTestId<HTMLTemplateElement>("preview-template")
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: Testing Library's text queries support fragments at runtime, but within is typed for HTMLElement.
    const content = within(template.content as DocumentFragment & HTMLElement)
    expect(content.getByText("Published")).toHaveTextContent("Published")
    await rerender(
      <template data-testid="preview-template" unsafeHTML={undefined}>
        <p>Managed</p>
      </template>,
    )

    expect(content.queryByText("Published")).toBeNull()
    expect(content.getByText("Managed")).toHaveTextContent("Managed")
  })
})

describe("rollback", () => {
  it("restores the original raw nodes when a later sibling fails to commit", async () => {
    const { rerender } = render(
      <>
        <div unsafeHTML="<p>First</p><p>Second</p>" />
        <aside />
      </>,
    )

    const first = screen.getByText("First")
    const second = screen.getByText("Second")
    const failure = new Error("commit failed")
    const title = {
      read: () => {
        throw failure
      },
    }
    await expect(
      rerender(
        <>
          <div unsafeHTML="<p>Speculative</p>" />
          <aside title={title} />
        </>,
      ),
    ).rejects.toThrow(failure)

    expect(screen.queryByText("Speculative")).not.toBeInTheDocument()
    expect(screen.getByText("First")).toBe(first)
    expect(first.nextSibling).toBe(second)
  })
})

describe("input-contract", () => {
  it("keeps raw markup in the snapshot of a headless root", () => {
    const root = mount(h("div", { unsafeHTML: "<b>Published</b>" }, h("p", {}, "Managed")))

    expect(snapshot(root)).toStrictEqual({
      tag: "div",
      props: { unsafeHTML: "<b>Published</b>" },
      children: [],
    })
    root.unmount()
  })

  it("accepts strings and null on native elements and rejects other values at runtime", () => {
    expectTypeOf<ElementProps<"div">["unsafeHTML"]>().toEqualTypeOf<string | null | undefined>()
    const invalid = (
      // @ts-expect-error Unsafe HTML requires a string, null, or undefined.
      <div unsafeHTML={123} />
    )

    expect(() => mount(invalid)).toThrow(INVALID_UNSAFE_HTML_PROP_ERROR)
  })
})
