import { defaultClientConditions, defaultServerConditions } from "vite"
import { defineProject } from "vitest/config"

import { uiHooks } from "./compiler/vite.ts"

export default defineProject({
  plugins: [uiHooks({ exclude: "**/tests/fixtures/uncompiled.ts" })],

  resolve: {
    // resolve workspace packages to their sources, see package.json#exports
    conditions: ["@owanturist/source", ...defaultClientConditions],
  },

  ssr: {
    resolve: {
      conditions: ["@owanturist/source", ...defaultServerConditions],
    },
  },

  test: {
    globals: true,
    isolate: true,
    setupFiles: "./setup-tests.ts",
  },
})
