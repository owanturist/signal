// @vitest-environment node

// biome-ignore lint/correctness/noNodejsModules: tests the Node.js build plugin against real source files
import { fileURLToPath } from "node:url"
import { createServer, defaultClientConditions } from "vite"

import { signalDomHooks } from "../../../compiler/vite"

it("preserves readable source identities", async ({ onTestFinished }) => {
  vi.stubEnv("NODE_ENV", "development")
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../../../", import.meta.url)),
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
