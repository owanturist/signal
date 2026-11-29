// biome-ignore lint/correctness/noNodejsModules: tests the Node.js build plugin against real source files
import { fileURLToPath } from "node:url"
import { Window } from "happy-dom"
import { build, createServer, defaultClientConditions } from "vite"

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

  const app = await server.transformRequest("/tests/fixtures/app.ts")
  const hooks = await server.transformRequest("/tests/fixtures/hooks.ts")

  expect(app?.code).toContain("tests/fixtures/app.ts:")
  expect(hooks?.code).toContain("tests/fixtures/hooks.ts:")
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
        entry: fileURLToPath(new URL("./fixtures/app.ts", import.meta.url)),
        formats: ["es"],
      },
    },
  })

  const bundle = Array.isArray(result) ? result[0] : result

  if (!(bundle && "output" in bundle)) {
    throw new Error("Expected one production bundle.")
  }

  const chunk = bundle.output.find((output) => output.type === "chunk" && output.isEntry)

  if (chunk?.type !== "chunk") {
    throw new Error("Expected an entry chunk.")
  }

  expect(chunk.code).not.toContain("tests/fixtures/app.ts:")
  expect(chunk.code).not.toContain("tests/fixtures/hooks.ts:")
  expect(chunk.code).toMatch(COMPACT_ID)
  expect(chunk.code).not.toContain("oxc-walker")
  expect(chunk.code).not.toContain("magic-string")

  const compiled = await import(`data:text/javascript,${encodeURIComponent(chunk.code)}`)
  const root = compiled.createApp()

  expect(root.tree()).toStrictEqual({
    tag: "div",
    props: {},
    children: ["0", ":", "0"],
  })

  root.unmount()

  const window = new Window()
  const container = window.document.createElement("main")
  const domRoot = compiled.createApp(container)

  expect(container.textContent).toBe("0:0")

  domRoot.unmount()

  expect(container.childNodes).toHaveLength(0)

  await window.happyDOM.close()
})
