// biome-ignore lint/correctness/noNodejsModules: tests the Node.js build plugin against real source files
import { fileURLToPath } from "node:url"
import { Window } from "happy-dom"
import { type Rolldown, build, createServer, defaultClientConditions } from "vite"

import { signalDomHooks } from "../compiler/vite"

const COMPACT_ID = /"[\w-]{12}:[\da-z]+"/u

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

  expect(root.tree()).toStrictEqual({
    tag: "button",
    props: { type: "button", onClick: expect.any(Function), title: expect.any(Object) },
    children: ["0", ":", "0"],
  })

  root.unmount()

  const keyPropRoot = compiled.createKeyPropApp()

  expect(keyPropRoot.tree()).toStrictEqual({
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
        entry: fileURLToPath(new URL("./fixtures/app.tsx", import.meta.url)),
        formats: ["es"],
      },
    },
  })

  const bundle = (Array.isArray(result) ? result[0] : result) as Rolldown.RolldownOutput

  expect(bundle).toHaveProperty("output")

  const chunk = bundle.output.find((output) => output.type === "chunk" && output.isEntry)

  expect(chunk).toMatchObject({ type: "chunk", isEntry: true })

  const { code } = chunk as Rolldown.OutputChunk

  expect(code).not.toContain("tests/fixtures/app.tsx:")
  expect(code).not.toContain("tests/fixtures/hooks.ts:")
  expect(code).toMatch(COMPACT_ID)
  expect(code).not.toContain("oxc-walker")
  expect(code).not.toContain("magic-string")

  const compiled = await import(`data:text/javascript,${encodeURIComponent(code)}`)
  const root = compiled.createApp()

  expect(root.tree()).toStrictEqual({
    tag: "button",
    props: { type: "button", onClick: expect.any(Function), title: expect.any(Object) },
    children: ["0", ":", "0"],
  })

  root.unmount()

  const keyPropRoot = compiled.createKeyPropApp()

  expect(keyPropRoot.tree()).toStrictEqual({
    tag: "span",
    props: {},
    children: ["ordinary prop"],
  })

  keyPropRoot.unmount()

  const window = new Window()
  const container = window.document.createElement("main")
  const domRoot = compiled.createApp(container)

  expect(container.textContent).toBe("0:0")
  expect(container.querySelector("button")?.title).toBe("0")

  container.querySelector("button")?.click()
  domRoot.flush()

  expect(container.textContent).toBe("1:0")
  expect(container.querySelector("button")?.title).toBe("1")

  domRoot.unmount()

  expect(container.childNodes).toHaveLength(0)

  await window.happyDOM.close()
})
