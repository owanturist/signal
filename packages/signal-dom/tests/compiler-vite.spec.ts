// biome-ignore lint/correctness/noNodejsModules: tests the Node.js build plugin against real source files
import { fileURLToPath } from "node:url"
import { within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { Window } from "happy-dom"
import { type Rolldown, build, createServer, defaultClientConditions } from "vite"

import { signalDomHooks } from "../compiler/vite"

const COMPACT_ID = /"[\w-]{12}:[\da-z]+"/u
const OPTIONAL_HELPER = /\/src\/(?:act|snapshot)\.ts$/u

async function buildFixture(name: string): Promise<Rolldown.OutputChunk> {
  const result = await build({
    configFile: false,
    root: fileURLToPath(new URL("../", import.meta.url)),
    logLevel: "silent",
    resolve: {
      conditions: ["@owanturist/source", ...defaultClientConditions],
    },
    plugins: [signalDomHooks()],
    build: {
      write: false,
      minify: false,
      lib: {
        entry: fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)),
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

it("keeps readable identities in development", async ({ onTestFinished }) => {
  vi.stubEnv("NODE_ENV", "development")
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../", import.meta.url)),
    logLevel: "silent",
    resolve: {
      conditions: ["@owanturist/source", ...defaultClientConditions],
    },
    plugins: [signalDomHooks()],
    server: { middlewareMode: true, watch: null, ws: false },
  })
  onTestFinished(() => server.close())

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

it("compiles a production bundle with compact identities and its runtime helpers", async ({
  onTestFinished,
}) => {
  vi.stubEnv("NODE_ENV", "production")
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  const { code, modules } = await buildFixture("app.tsx")

  expect(
    modules[fileURLToPath(new URL("../src/act.ts", import.meta.url))]?.renderedLength,
  ).toBeGreaterThan(0)
  expect(
    modules[fileURLToPath(new URL("../src/snapshot.ts", import.meta.url))]?.renderedLength,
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

  const window = new Window()
  const document = window.document as unknown as Document
  const container = document.createElement("main")
  const user = userEvent.setup({ document })

  document.body.append(container)

  const domRoot = compiled.createApp(container)

  expect(container.textContent).toBe("0:0")
  expect(within(container).getByRole("button", { name: "0:0" })).toHaveAttribute("title", "0")

  await user.click(within(container).getByRole("button", { name: "0:0" }))

  expect(container.textContent).toBe("1:0")
  expect(within(container).getByRole("button", { name: "1:0" })).toHaveAttribute("title", "1")

  domRoot.unmount()

  expect(container.childNodes).toHaveLength(0)

  await window.happyDOM.close()
})

it("tree-shakes optional root helpers while keeping automatic DOM updates", async ({
  onTestFinished,
}) => {
  vi.stubEnv("NODE_ENV", "production")
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  const { code, modules } = await buildFixture("production.ts")
  const includedHelpers = Object.entries(modules).filter(
    ([id, module]) => OPTIONAL_HELPER.test(id) && module.renderedLength > 0,
  )
  const compiled = await import(`data:text/javascript,${encodeURIComponent(code)}`)
  const window = new Window()
  const document = window.document as unknown as Document
  const container = document.createElement("main")
  const user = userEvent.setup({ document })

  onTestFinished(() => window.happyDOM.close())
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
