import { Signal } from "@owanturist/signal"
import {
  type Container,
  ErrorBoundary,
  type Node,
  Portal,
  type PortalProps,
  SuspenseBoundary,
  keyed,
  mount,
  use,
  useEffect,
} from "@owanturist/signal-dom"
import { screen, within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"

import { deferred, render, text } from "./helpers"
import { RERENDER_UNMOUNTED_ROOT_ERROR } from "./fixtures/errors"

const CLEARED_PORTAL_TARGET_ERROR = new Error(
  'Cannot update "Portal" because its target was cleared.',
)

describe("public-types", () => {
  it("requires a nullable container and accepts node children", () => {
    expectTypeOf<PortalProps>().toEqualTypeOf<{
      readonly target: Container | null
      readonly children?: Node
    }>()
    const missing = (
      // @ts-expect-error A portal requires a target.
      <Portal />
    )
    const callback = (
      <Portal target={null}>
        {
          // @ts-expect-error A portal takes ordinary JSX children.
          () => <p>content</p>
        }
      </Portal>
    )

    expectTypeOf([missing, callback]).toExtend<Node>()
  })
})

describe("initial", () => {
  it("waits for a DOM ref before mounting the children", async () => {
    const log: Array<string> = []

    const target = Signal<HTMLElement | null>(null)
    const Content = () => {
      log.push("render")
      return <p>message</p>
    }

    const App = ({ open }: { open: boolean }) => (
      <>
        {open && <aside ref={target}>existing</aside>}
        <Portal target={use(target)}>
          <Content />
        </Portal>
      </>
    )

    const { rerender } = render(<App open={false} />)

    expect(screen.queryByText("message")).toBeNull()
    expect(log).toStrictEqual([])
    await rerender(<App open={true} />)

    expect(screen.getByRole("complementary")).toHaveTextContent("existingmessage")
    expect(log).toStrictEqual(["render"])
  })

  it("creates SVG nodes in the detached target's namespace and document", () => {
    const owner = document.implementation.createHTMLDocument()
    const target = owner.createElementNS("http://www.w3.org/2000/svg", "svg")

    const { container } = render(
      <Portal target={target}>
        <circle />
      </Portal>,
    )

    expect(container).toBeEmptyDOMElement()
    expect(target.firstElementChild?.localName).toBe("circle")
    expect(target.firstElementChild?.namespaceURI).toBe(target.namespaceURI)
    expect(target.firstElementChild?.ownerDocument).toBe(owner)
  })
})

describe("update", () => {
  it("keeps the host's own children before the portal when its label changes", async () => {
    const { rerender } = render(<aside>first</aside>)
    const host = screen.getByRole("complementary")

    render(
      <Portal target={host}>
        <p>dialog</p>
      </Portal>,
    )

    const dialog = screen.getByText("dialog")
    expect(host).toHaveTextContent("firstdialog")
    await rerender(<aside>second</aside>)

    expect(host).toHaveTextContent("seconddialog")
    expect(screen.getByText("dialog")).toBe(dialog)
  })

  it("keeps a portal's position among other destination children when its empty range fills", async () => {
    const target = document.createElement("aside")
    const App = ({ value }: { value?: string }) => (
      <>
        <Portal target={target}>{value}</Portal>
        <Portal target={target}>second</Portal>
      </>
    )

    const { rerender } = render(<App />)

    expect(target).toHaveTextContent("second")
    await rerender(<App value="first" />)

    expect(target).toHaveTextContent("firstsecond")
  })

  it("retains children at the same target and remounts them when the target changes", async () => {
    const log: Array<string> = []

    const first = document.createElement("aside")
    const second = document.createElement("aside")

    const Content = ({ label }: { label: string }) => {
      useEffect(() => {
        log.push("start")
        return () => {
          log.push("stop")
        }
      }, [])
      return <p>{label}</p>
    }

    const App = ({ target, label }: { target: Container | null; label: string }) => (
      <Portal target={target}>
        <Content label={label} />
      </Portal>
    )

    const { rerender } = render(<App target={first} label="one" />)

    const original = within(first).getByText("one")
    expect(log).toStrictEqual(["start"])
    await rerender(<App target={first} label="two" />)

    expect(within(first).getByText("two")).toBe(original)
    expect(log).toStrictEqual(["start"])
    await rerender(<App target={second} label="three" />)

    expect(first.childNodes).toHaveLength(0)
    expect(within(second).getByText("three")).not.toBe(original)
    expect(log).toStrictEqual(["start", "stop", "start"])
    await rerender(<App target={null} label="four" />)

    expect(second.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["start", "stop", "start", "stop"])
  })

  it("follows a fragment's mounted range after the fragment is inserted elsewhere", async () => {
    const fragment = document.createDocumentFragment()
    const shadow = document.createElement("div").attachShadow({ mode: "open" })

    const { rerender, unmount } = render(<Portal target={fragment}>first</Portal>)

    expect(fragment).toHaveTextContent("first")
    shadow.append(fragment)
    await rerender(
      <Portal target={fragment}>
        <p>second</p>
      </Portal>,
    )

    expect(shadow).toHaveTextContent("second")
    expect(fragment.childNodes).toHaveLength(0)
    unmount()

    expect(shadow.childNodes).toHaveLength(0)
  })
})

describe("unmount", () => {
  it("discards the replacement when a departing ref unmounts its own root", async () => {
    const target = document.createElement("aside")
    const next = document.createElement("aside")
    const view = render(
      <Portal target={target}>
        <p
          ref={(element) => {
            if (element === null) {
              view.unmount()
            }
          }}
        >
          first
        </p>
      </Portal>,
    )

    expect(target).toHaveTextContent("first")
    await view.rerender(
      <section>
        <Portal target={next}>second</Portal>
      </section>,
    )

    expect(view.container.childNodes).toHaveLength(0)
    expect(target.childNodes).toHaveLength(0)
    expect(next.childNodes).toHaveLength(0)
    await expect(view.rerender("again")).rejects.toThrow(RERENDER_UNMOUNTED_ROOT_ERROR)
  })

  it("restores the outgoing ranges and refs when a later DOM update fails", async () => {
    const log: Array<Element | null> = []

    const target = document.createElement("aside")
    const nested = document.createElement("aside")
    const ref = (element: Element | null) => log.push(element)
    const failedTitle = {
      read: () => {
        throw new Error("binding failed")
      },
    }

    const view = render(
      <>
        <Portal target={target}>
          <p ref={ref}>original</p>
          <Portal target={nested}>nested</Portal>
        </Portal>
        <p />
      </>,
    )

    const original = within(target).getByText("original")
    const firstRange = Array.from(target.childNodes)
    const nestedRange = Array.from(nested.childNodes)
    expect(nested).toHaveTextContent("nested")
    expect(log).toStrictEqual([original])
    await expect(
      view.rerender(
        <>
          <Portal target={null} />
          <p title={failedTitle} />
        </>,
      ),
    ).rejects.toThrow(new Error("binding failed"))

    expect(Array.from(target.childNodes)).toStrictEqual(firstRange)
    expect(Array.from(nested.childNodes)).toStrictEqual(nestedRange)
    expect(log).toStrictEqual([original])
    view.unmount()

    expect(log).toStrictEqual([original, null])
  })

  it("replaces a portal in its own root container before the next surviving sibling", async () => {
    const container = document.createElement("main")
    const { rerender, unmount } = render(<Portal target={container}>dialog</Portal>, { container })
    const sibling = document.createTextNode("sibling")
    container.append(sibling)

    expect(container).toHaveTextContent("dialogsibling")
    await rerender(<p>replacement</p>)

    expect(container).toHaveTextContent("replacementsibling")
    unmount()

    expect(Array.from(container.childNodes)).toStrictEqual([sibling])
  })

  it.each([
    {
      action: "clearing the target",
      remove: (view: ReturnType<typeof render>) => view.rerender(<Portal target={null} />),
    },
    {
      action: "replacing the root content with a failing ref",
      remove: (view: ReturnType<typeof render>) =>
        view.rerender(
          <p
            ref={(element) => {
              if (element !== null) {
                throw new Error("replacement ref failed")
              }
            }}
          >
            replacement
          </p>,
        ),
    },
    {
      action: "unmounting the root",
      remove: (view: ReturnType<typeof render>) => view.act(view.unmount),
    },
  ])("finishes cleanup before reporting the first failure when $action", async ({ remove }) => {
    const log: Array<string> = []

    const target = document.createElement("aside")
    const nested = document.createElement("aside")

    const Content = () => {
      useEffect(
        () => () => {
          log.push("effect cleanup")
          throw new Error("effect cleanup failed")
        },
        [],
      )
      return (
        <>
          <p
            ref={(element) => {
              if (element === null) {
                log.push(`detach:${target.childNodes.length}:${nested.childNodes.length}`)
                throw new Error("ref detach failed")
              }
            }}
          >
            message
          </p>
          <Portal target={nested}>
            <button type="button" onClick={() => log.push("click")}>
              Nested
            </button>
          </Portal>
        </>
      )
    }

    const view = render(
      <Portal target={target}>
        <Content />
      </Portal>,
    )

    const button = within(nested).getByRole("button", { name: "Nested" })
    expect(target).toHaveTextContent("message")
    expect(log).toStrictEqual([])
    await expect(remove(view)).rejects.toThrow(new Error("ref detach failed"))
    expect(log).toStrictEqual(["detach:0:0", "effect cleanup"])

    expect(target.childNodes).toHaveLength(0)
    expect(nested.childNodes).toHaveLength(0)
    // Dispatch directly to the detached node to observe whether its listener was released.
    button.click()
    view.unmount()

    expect(view.container.childNodes).toHaveLength(0)
    expect(log).toStrictEqual(["detach:0:0", "effect cleanup"])
  })

  it("removes only the departing range, including its nested portal", async () => {
    const target = document.createElement("aside")
    const nested = document.createElement("div").attachShadow({ mode: "open" })
    const existing = document.createTextNode("existing")
    target.append(existing)

    const App = ({ open }: { open: boolean }) => (
      <>
        {open &&
          keyed("first", () => (
            <Portal target={target}>
              first<Portal target={nested}>nested</Portal>
            </Portal>
          ))}
        {keyed("second", () => (
          <Portal target={target}>
            <p>second</p>
          </Portal>
        ))}
      </>
    )

    const { rerender, unmount } = render(<App open={true} />)

    const survivor = within(target).getByText("second")
    expect(target).toHaveTextContent("existingfirstsecond")
    expect(nested).toHaveTextContent("nested")
    await rerender(<App open={false} />)

    expect(nested.childNodes).toHaveLength(0)
    expect(target).toHaveTextContent("existingsecond")
    expect(within(target).getByText("second")).toBe(survivor)
    unmount()

    expect(Array.from(target.childNodes)).toStrictEqual([existing])
  })
})

describe("event-handler", () => {
  it("delivers clicks to physical ancestors while bypassing the JSX parent button", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()

    render(
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: observes native propagation through a physical ancestor.
      <fieldset onClickCapture={() => log.push("capture")} onClick={() => log.push("bubble")}>
        <legend>Destination</legend>
      </fieldset>,
    )
    const target = screen.getByRole("group", { name: "Destination" })

    render(
      <button
        type="button"
        onClickCapture={() => log.push("outer capture")}
        onClick={() => log.push("outer click")}
      >
        Outer
        <Portal target={target}>
          <button type="button" onClick={() => log.push("inner")}>
            Inner
          </button>
        </Portal>
      </button>,
    )

    expect(log).toStrictEqual([])
    await user.click(screen.getByRole("button", { name: "Inner" }))

    expect(log).toStrictEqual(["capture", "inner", "bubble"])
  })

  it("bubbles submit through the destination while bypassing the JSX parent form", async () => {
    const log: Array<string> = []

    const user = userEvent.setup()
    render(<section aria-label="Destination" onSubmit={() => log.push("destination")} />)
    const target = screen.getByRole("region", { name: "Destination" })

    render(
      <form aria-label="Outer" onSubmit={() => log.push("outer")}>
        <Portal target={target}>
          <form
            aria-label="Inner"
            onSubmit={(event) => {
              event.preventDefault()
              log.push("inner")
            }}
          >
            <button type="submit">Save</button>
          </form>
        </Portal>
      </form>,
    )

    expect(log).toStrictEqual([])
    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(log).toStrictEqual(["inner", "destination"])
  })
})

describe("independent-roots", () => {
  it("clears an existing portal's DOM when a new root mounts into its destination", () => {
    const target = document.createElement("aside")
    target.append("old")

    const source = render(
      <Portal target={target}>
        <output>portal</output>
      </Portal>,
    )

    expect(target).toHaveTextContent("oldportal")
    render(<p>host</p>, { container: target })

    expect(target).toHaveTextContent("host")
    expect(target.childNodes).toHaveLength(1)
    source.unmount()

    expect(target).toHaveTextContent("host")
  })

  it("settles shared-target portals on the root that rendered each one", async () => {
    const target = document.createElement("aside")
    const count = Signal(0)

    const first = render(
      <Portal target={target}>
        <output aria-label="First">{count}</output>
      </Portal>,
    )
    const second = render(
      <Portal target={target}>
        <output aria-label="Second">{count}</output>
      </Portal>,
    )

    const firstOutput = within(target).getByRole("status", { name: "First" })
    const secondOutput = within(target).getByRole("status", { name: "Second" })
    expect(firstOutput).toHaveTextContent("0")
    expect(secondOutput).toHaveTextContent("0")
    const firstUpdate = first.act(() => count.write(1))

    expect(firstOutput).toHaveTextContent("1")
    expect(secondOutput).toHaveTextContent("0")
    await Promise.all([firstUpdate, second.act()])

    expect(secondOutput).toHaveTextContent("1")
  })
})

describe("errors", () => {
  it("throws when updating a portal after another root cleared its target", async () => {
    const target = document.createElement("aside")
    const { rerender } = render(<Portal target={target}>before</Portal>)

    expect(target).toHaveTextContent("before")
    render(<p>host</p>, { container: target })

    await expect(rerender(<Portal target={target}>after</Portal>)).rejects.toThrow(
      CLEARED_PORTAL_TARGET_ERROR,
    )
    expect(target).toHaveTextContent("host")
  })

  it("shows the source error fallback when a portaled update reaches a cleared target", async () => {
    const target = document.createElement("aside")
    const count = Signal(0)

    const { act } = render(
      <ErrorBoundary fallback={({ error }) => <p role="alert">{String(error)}</p>}>
        <Portal target={target}>{count}</Portal>
      </ErrorBoundary>,
    )

    expect(target).toHaveTextContent("0")
    expect(screen.queryByRole("alert")).toBeNull()
    render(<p>host</p>, { container: target })
    await act(() => count.write(1))

    expect(screen.getByRole("alert")).toHaveTextContent(
      'Error: Cannot update "Portal" because its target was cleared.',
    )
    expect(target).toHaveTextContent("host")
  })

  it("hides nested portal ranges during suspension and restores their elements on reveal", async () => {
    const target = document.createElement("aside")
    const nested = document.createElement("aside")
    const pending = deferred<string>()
    const wait = Signal(false)

    const Content = () => <p>{use(wait) ? use(pending.promise) : "ready"}</p>

    const { act } = render(
      <SuspenseBoundary fallback={<p>loading</p>}>
        <Portal target={target}>
          <section aria-label="Dialog">
            <Portal target={nested}>
              <Content />
            </Portal>
          </section>
        </Portal>
      </SuspenseBoundary>,
    )

    const dialog = within(target).getByRole("region", { name: "Dialog" })
    const original = within(nested).getByText("ready")
    expect(screen.queryByText("loading")).toBeNull()
    await act(() => wait.write(true))

    expect(target).not.toContainElement(dialog)
    expect(nested).not.toContainElement(original)
    expect(screen.getByText("loading")).toBeInTheDocument()
    await act(async () => {
      pending.resolve("settled")
      await pending.promise
    })

    expect(within(target).getByRole("region", { name: "Dialog" })).toBe(dialog)
    expect(within(nested).getByText("settled")).toBe(original)
    expect(screen.queryByText("loading")).toBeNull()
  })

  it("rolls back remote DOM when a commit fails inside the source error boundary", () => {
    const target = document.createElement("aside")
    const failure = new Error("binding failed")
    const title = {
      read: () => {
        throw failure
      },
    }

    render(
      <ErrorBoundary fallback={({ error }) => <p role="alert">{String(error)}</p>}>
        <Portal target={target}>
          <p>speculative</p>
          <p title={title} />
        </Portal>
      </ErrorBoundary>,
    )

    expect(screen.getByRole("alert")).toHaveTextContent("Error: binding failed")
    expect(target.childNodes).toHaveLength(0)
  })
})

describe("children", () => {
  it("includes available portal content in headless snapshots", () => {
    const target = document.createElement("aside")

    const root = mount(<Portal target={target}>message</Portal>)

    expect(text(root)).toBe("message")
    expect(target.childNodes).toHaveLength(0)
    root.unmount()
  })
})
