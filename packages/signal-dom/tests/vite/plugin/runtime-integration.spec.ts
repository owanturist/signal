// @vitest-environment node

// biome-ignore lint/correctness/noNodejsModules: tests the Node.js build plugin against real source files
import { fileURLToPath } from "node:url"
import { within } from "@testing-library/dom"
import userEvent from "@testing-library/user-event"
import { Window } from "happy-dom"
import { type Rolldown, build, defaultClientConditions } from "vite"

import { signalDomHooks } from "../../../compiler/vite"

const OPTIONAL_HELPER = /\/src\/(?:act|snapshot)\.ts$/u

async function buildFixture(name: string): Promise<Rolldown.OutputChunk> {
  const result = await build({
    configFile: false,
    root: fileURLToPath(new URL("../../../", import.meta.url)),
    logLevel: "silent",
    resolve: {
      conditions: ["@owanturist/source", ...defaultClientConditions],
    },
    plugins: [signalDomHooks()],
    build: {
      write: false,
      minify: false,
      lib: {
        entry: fileURLToPath(new URL(`../../fixtures/${name}`, import.meta.url)),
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
