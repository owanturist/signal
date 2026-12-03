import { fileURLToPath } from "node:url"
import { type FilterPattern, type Plugin, createFilter, normalizePath } from "vite"

import { transformHooks } from "./transform.ts"

const SOURCE_FILE = /\.[cm]?[jt]sx?$/u
const RUNTIME_DIRECTORY = normalizePath(fileURLToPath(new URL("../src/", import.meta.url)))

interface HooksOptions {
  readonly include?: FilterPattern
  readonly exclude?: FilterPattern
}

/**
 * Assigns hook identities and context display names before Vite strips TypeScript or lowers JSX.
 */
function signalDomHooks(options: HooksOptions = {}): Plugin {
  const filter = createFilter(options.include, options.exclude)
  let root = ""
  let production = false

  return {
    name: "@owanturist/signal-dom/hooks",
    enforce: "pre",
    configResolved({ root: configuredRoot, isProduction }) {
      root = configuredRoot
      production = isProduction
    },
    transform(source, id) {
      const filename = normalizePath(id.split("?")[0] ?? id)

      if (
        filename.startsWith("\0") ||
        filename.includes("/node_modules/") ||
        filename.startsWith(RUNTIME_DIRECTORY) ||
        !SOURCE_FILE.test(filename) ||
        !filter(filename)
      ) {
        return null
      }

      return transformHooks(source, { filename, root, production })
    },
  }
}

export type { HooksOptions }
export { signalDomHooks }
