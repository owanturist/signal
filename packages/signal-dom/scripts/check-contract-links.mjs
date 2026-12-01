import { readFileSync, statSync } from "node:fs"
import process from "node:process"
import { fileURLToPath } from "node:url"

const NON_FILE_LINK = /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/iu

const document = new URL("../CONTRACTS.md", import.meta.url)
const markdown = readFileSync(document, "utf8")
const targets = new Set(
  Array.from(markdown.matchAll(/\]\((?<target>[^)]+)\)/gu), (match) => match.groups.target),
)
const missing = Array.from(targets)
  .filter((target) => !NON_FILE_LINK.test(target))
  .filter((target) => !statSync(new URL(target, document), { throwIfNoEntry: false })?.isFile())

if (missing.length > 0) {
  console.error(`Broken file links in ${fileURLToPath(document)}:\n${missing.join("\n")}`)
  process.exitCode = 1
} else {
  console.log("CONTRACTS.md file links are valid.")
}
