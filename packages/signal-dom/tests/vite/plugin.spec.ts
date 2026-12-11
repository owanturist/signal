// @vitest-environment node

// biome-ignore lint/correctness/noNodejsModules: tests the Node.js build plugin against real source files
import { fileURLToPath } from "node:url"
import { within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { Window } from "happy-dom"
import { type Rolldown, build, createServer, defaultClientConditions } from "vite"

import { signalDomHooks } from "../../compiler/vite"

const OPTIONAL_CUSTOM_HOOK_CALL_ERROR = new Error(
  "project/app.ts:1:1: Optional calls to custom hooks are not supported.",
)

const COMPACT_ID = /"[\w-]{12}:[\da-z]+"/u

async function buildFixture(name: string): Promise<Rolldown.OutputChunk> {
  const result = await build({
    configFile: false,
    root: fileURLToPath(new URL("../../", import.meta.url)),
    logLevel: "silent",
    resolve: {
      conditions: ["@owanturist/source", ...defaultClientConditions],
    },
    plugins: [signalDomHooks()],
    build: {
      write: false,
      minify: false,
      lib: {
        entry: fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)),
        formats: ["es"],
      },
    },
  })

  const bundle = (Array.isArray(result) ? result[0] : result) as Rolldown.RolldownOutput

  expect(bundle).toHaveProperty("output")

  const chunk = bundle.output.find((output) => output.type === "chunk" && output.isEntry)

  expect(chunk).toMatchObject({ type: "chunk", isEntry: true })

  return chunk as Rolldown.OutputChunk
}

const OPTIONAL_HELPER = /\/src\/(?:act|snapshot)\.ts$/u

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("development", () => {
  let server: Awaited<ReturnType<typeof createServer>> | undefined

  afterEach(async () => {
    await server?.close()
    server = undefined
  })

  it("preserves readable source identities", async () => {
    vi.stubEnv("NODE_ENV", "development")

    server = await createServer({
      configFile: false,
      root: fileURLToPath(new URL("../../", import.meta.url)),
      logLevel: "silent",
      resolve: {
        conditions: ["@owanturist/source", ...defaultClientConditions],
      },
      plugins: [signalDomHooks()],
      server: { middlewareMode: true, watch: null, ws: false },
    })

    const app = await server.transformRequest("/tests/fixtures/app.tsx")
    const hooks = await server.transformRequest("/tests/fixtures/hooks.ts")

    expect(app?.code).toContain("tests/fixtures/app.tsx:")
    expect(app?.code).toContain("/jsx-dev-runtime")
    expect(hooks?.code).toContain("tests/fixtures/hooks.ts:")

    const compiled = await server.ssrLoadModule("/tests/fixtures/app.tsx")
    const root = compiled.createApp()

    expect(compiled.snapshot(root)).toStrictEqual({
      tag: "button",
      props: { type: "button", onClick: expect.any(Function), title: expect.any(Object) },
      children: ["0", ":", "0"],
    })

    root.unmount()

    const keyPropRoot = compiled.createKeyPropApp()

    expect(compiled.snapshot(keyPropRoot)).toStrictEqual({
      tag: "span",
      props: {},
      children: ["ordinary prop"],
    })

    keyPropRoot.unmount()
  })
})

describe("production", () => {
  it("bundles generated display names for lazy and memo wrappers", async () => {
    vi.stubEnv("NODE_ENV", "production")

    const { code } = await buildFixture("wrapper-display-names.ts")
    const compiled = await import(`data:text/javascript,${encodeURIComponent(code)}`)

    expect(compiled.Settings.displayName).toBe("Settings")
    expect(compiled.Panel.displayName).toBe("Panel")
  })

  it("bundles compact identities with the required runtime helpers", async () => {
    vi.stubEnv("NODE_ENV", "production")

    const { code, modules } = await buildFixture("app.tsx")

    expect(
      modules[fileURLToPath(new URL("../../src/act.ts", import.meta.url))]?.renderedLength,
    ).toBeGreaterThan(0)
    expect(
      modules[fileURLToPath(new URL("../../src/snapshot.ts", import.meta.url))]?.renderedLength,
    ).toBeGreaterThan(0)
    expect(code).not.toContain("tests/fixtures/app.tsx:")
    expect(code).not.toContain("tests/fixtures/hooks.ts:")
    expect(code).toMatch(COMPACT_ID)
    expect(code).not.toContain("oxc-walker")
    expect(code).not.toContain("magic-string")

    const compiled = await import(`data:text/javascript,${encodeURIComponent(code)}`)
    const root = compiled.createApp()

    expect(compiled.snapshot(root)).toStrictEqual({
      tag: "button",
      props: { type: "button", onClick: expect.any(Function), title: expect.any(Object) },
      children: ["0", ":", "0"],
    })

    root.unmount()

    const keyPropRoot = compiled.createKeyPropApp()

    expect(compiled.snapshot(keyPropRoot)).toStrictEqual({
      tag: "span",
      props: {},
      children: ["ordinary prop"],
    })

    keyPropRoot.unmount()
  })
})

describe("runtime-integration", () => {
  let window: Window | undefined

  afterEach(async () => {
    await window?.happyDOM.close()
    window = undefined
  })

  it("tree-shakes optional root helpers while keeping automatic DOM updates", async () => {
    vi.stubEnv("NODE_ENV", "production")

    const { code, modules } = await buildFixture("production.ts")
    const includedHelpers = Object.entries(modules).filter(
      ([id, module]) => OPTIONAL_HELPER.test(id) && module.renderedLength > 0,
    )
    const compiled = await import(`data:text/javascript,${encodeURIComponent(code)}`)
    window = new Window()
    const document = window.document as unknown as Document
    const container = document.createElement("main")
    const user = userEvent.setup({ document })

    document.body.append(container)

    const root = compiled.createApp(container)

    expect(within(container).getByRole("button", { name: "0:0" })).toHaveAttribute("title", "0")
    expect(Object.keys(root)).toStrictEqual(["unmount"])
    expect(includedHelpers).toStrictEqual([])

    await user.click(within(container).getByRole("button", { name: "0:0" }))

    expect(within(container).getByRole("button", { name: "1:0" })).toHaveAttribute("title", "1")

    root.unmount()

    expect(container).toBeEmptyDOMElement()
  })
})

describe("source-preservation", () => {
  it.each(["js", "mjs", "cjs", "ts", "mts", "cts", "jsx", "tsx"])(
    "transforms .%s sources including query suffixes",
    async (extension) => {
      const plugin = signalDomHooks()
      const transform = plugin.transform as (this: object, source: string, id: string) => unknown
      const source = 'import { useRef } from "@owanturist/signal-dom"; useRef(0)'

      const result = await transform.call({}, source, `/project/app.${extension}?direct`)

      expect(result).toHaveProperty("code", expect.stringContaining("compiler-runtime"))
    },
  )

  it.each([
    { id: "/project/app.ts", options: { include: "**/app.ts" }, transformed: true },
    { id: "/project/other.ts", options: { include: "**/app.ts" }, transformed: false },
    { id: "/project/app.ts", options: { exclude: "**/app.ts" }, transformed: false },
    { id: "\0virtual.ts", options: {}, transformed: false },
    { id: "/project/node_modules/dependency.ts", options: {}, transformed: false },
    {
      id: fileURLToPath(new URL("../../src/hooks.ts", import.meta.url)),
      options: {},
      transformed: false,
    },
    { id: "/project/app.css", options: {}, transformed: false },
  ])("filters $id with $options", async ({ id, options, transformed }) => {
    const plugin = signalDomHooks(options)
    const transform = plugin.transform as (this: object, source: string, id: string) => unknown
    const source = 'import { useRef } from "@owanturist/signal-dom"; useRef(0)'

    const result = await transform.call({}, source, id)

    expect(result !== null).toBe(transformed)
  })
})

describe("errors", () => {
  it("reports source locations for accepted files while skipping excluded failures", () => {
    const plugin = signalDomHooks({ exclude: "**/ignored.ts" })
    const transform = plugin.transform as (this: object, source: string, id: string) => unknown
    const source = "useCustom?.()"

    expect(transform.call({}, source, "project/ignored.ts")).toBeNull()
    expect(() => transform.call({}, source, "project/app.ts")).toThrow(
      OPTIONAL_CUSTOM_HOOK_CALL_ERROR,
    )
  })
})
