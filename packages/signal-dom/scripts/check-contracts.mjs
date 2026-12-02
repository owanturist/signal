import { readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import { walk } from "oxc-walker"
import { parseSync } from "vite"

const COLUMN_CONTENT = /[^|]+/gu
const SPEC = /\.spec\.[cm]?[jt]sx?$/u
const NON_FILE_LINK = /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/iu
const REUSED_EVIDENCE = /\b(?:see|reuses?)\b/iu
const MARKDOWN_FORMAT = /`|\*\*/gu
const ROW_SEPARATOR = /(?<!\\)\|/u
const LINE_SEPARATOR = /\r?\n/u
const TABLE_SEPARATOR = /^\|\s*:?-+/u
const ALIGNMENT_CELL = /^:?-+:?$/u
const LINKS = /\]\((?<target>[^)]+)\)/gu
const OPERATION_LINK = /^\[(?<operation>[^\]]+)\]\((?<target>[^)]+)\)$/u
const TESTS_PREFIX = /^\.\/tests\//u
const UNRESOLVED = /🚨|⚠|❓|\b(?:TODO|TBD)\b/iu

function plainText(value) {
  return value.replace(MARKDOWN_FORMAT, "").trim()
}

function splitRow(line) {
  return line
    .trim()
    .slice(1, -1)
    .split(ROW_SEPARATOR)
    .map((cell) => cell.trim())
}

function callPath(node) {
  if (node.type === "Identifier") {
    return [node.name]
  }

  if (node.type === "CallExpression") {
    return callPath(node.callee)
  }

  if (node.type === "MemberExpression" && !node.computed) {
    return [...callPath(node.object), node.property.name]
  }

  return []
}

function readSuite(statement, filename, suites, errors) {
  if (statement.type !== "ExpressionStatement" || statement.expression.type !== "CallExpression") {
    return
  }

  const call = statement.expression
  const [name, ...modifiers] = callPath(call.callee)

  if (name === "it" || name === "test") {
    errors.push(`${filename}: tests must be inside a column's describe block`)
    return
  }

  if (name !== "describe") {
    return
  }

  const title = call.arguments[0]
  const callback = call.arguments[1]

  if (modifiers.length > 0 || title?.type !== "Literal" || typeof title.value !== "string") {
    errors.push(`${filename}: use a plain describe with a literal column title`)
    return
  }

  if (suites.has(title.value)) {
    errors.push(`${filename}: duplicate describe "${title.value}"`)
  }

  suites.add(title.value)
  let tests = 0

  if (callback?.type === "ArrowFunctionExpression" || callback?.type === "FunctionExpression") {
    walk(callback.body, {
      enter(node) {
        if (node.type !== "CallExpression") {
          return
        }

        const [callee, ...options] = callPath(node.callee)

        if (callee === "describe") {
          errors.push(`${filename}: nested describe blocks do not represent matrix columns`)
        }

        if (callee === "it" || callee === "test") {
          if (
            options.some((option) => ["skip", "skipIf", "runIf", "todo", "only"].includes(option))
          ) {
            errors.push(
              `${filename}: "${title.value}" contains a skipped, pending, or focused test`,
            )
          }

          const body = node.arguments.at(-1)

          if (
            node.arguments.length > 1 &&
            (body.type === "ArrowFunctionExpression" || body.type === "FunctionExpression")
          ) {
            tests += 1
          }
        }
      },
    })
  }

  if (tests === 0) {
    errors.push(`${filename}: describe "${title.value}" has no tests`)
  }
}

function specSuites(filename, source, errors) {
  const parsed = parseSync(filename, source)
  const suites = new Set()

  if (parsed.errors.length > 0) {
    errors.push(`${filename}: cannot parse spec: ${parsed.errors[0].message}`)
    return suites
  }

  for (const statement of parsed.program.body) {
    readSuite(statement, filename, suites, errors)
  }

  if (suites.size === 0) {
    errors.push(`${filename}: no column describe blocks found`)
  }

  return suites
}

/**
 * Checks structure and declared evidence. Assertions still need human review.
 * Spec sources are parsed rather than executed, so fixture strings are ignored.
 */
function checkContracts(markdown, specs, fileExists) {
  const errors = []
  const rows = new Map()
  const owners = new Map()
  const lines = markdown.split(LINE_SEPARATOR)
  let columns = []

  for (const match of markdown.matchAll(LINKS)) {
    const { target } = match.groups

    if (!(NON_FILE_LINK.test(target) || fileExists(target))) {
      errors.push(`Broken file link: ${target}`)
    }
  }

  lines.forEach((line, index) => {
    if (!line.startsWith("|")) {
      columns = []
      return
    }

    const cells = splitRow(line)

    if (TABLE_SEPARATOR.test(lines[index + 1] ?? "")) {
      columns = cells.slice(1).map(plainText)

      if (columns.some((column) => column === "") || new Set(columns).size !== columns.length) {
        errors.push(`CONTRACTS.md:${index + 1}: empty or duplicate column title`)
      }

      return
    }

    if (ALIGNMENT_CELL.test(cells[0])) {
      return
    }

    const location = `CONTRACTS.md:${index + 1}`

    if (columns.length === 0 || cells.length !== columns.length + 1) {
      errors.push(`${location}: matrix row does not match its header`)
      return
    }

    const link = OPERATION_LINK.exec(cells[0])
    const operation = plainText(link?.groups.operation ?? cells[0])
    const target = link?.groups.target
    let row = rows.get(operation)

    if (row === undefined) {
      row = { target, cells: new Map() }
      rows.set(operation, row)
    } else if (row.target !== target) {
      errors.push(`${location}: ${operation} must use the same spec in every table`)
    }

    if (target !== undefined) {
      if (!SPEC.test(target) || target.replace(TESTS_PREFIX, "").replace(SPEC, "") !== operation) {
        errors.push(
          `${location}: ${operation} must link to its matching tests/${operation}.spec file`,
        )
      }

      if (owners.has(target) && owners.get(target) !== operation) {
        errors.push(`${location}: ${target} is linked by more than one operation`)
      }

      owners.set(target, operation)
    }

    for (const [offset, column] of columns.entries()) {
      const cell = cells[offset + 1]
      const descriptions = row.cells.get(column) ?? []
      descriptions.push({ cell, location })
      row.cells.set(column, descriptions)

      if (cell === "" || UNRESOLVED.test(cell)) {
        errors.push(`${location}: ${operation} × ${column} is unresolved`)
      }
    }
  })

  if (rows.size === 0) {
    errors.push("CONTRACTS.md: no matrix rows found")
  }

  for (const filename of specs.keys()) {
    if (!owners.has(filename)) {
      errors.push(`${filename}: spec has no operation row in CONTRACTS.md`)
    }
  }

  for (const [operation, row] of rows) {
    const source = specs.get(row.target)
    const suites = source === undefined ? new Set() : specSuites(row.target, source, errors)

    for (const suite of suites) {
      if (!row.cells.has(suite)) {
        errors.push(`${row.target}: describe "${suite}" has no matching matrix column`)
      } else if (row.cells.get(suite).every(({ cell }) => cell === "—")) {
        errors.push(`${row.target}: describe "${suite}" exists for an inapplicable cell`)
      }
    }

    for (const [column, descriptions] of row.cells) {
      for (const { cell, location } of descriptions) {
        if (cell !== "—" && !suites.has(column) && !REUSED_EVIDENCE.test(cell)) {
          errors.push(
            `${location}: ${operation} × ${column} needs describe "${column}" or an explicit See/Reuses evidence reference`,
          )
        }
      }
    }
  }

  return errors
}

function readSpecs(directory, base = directory) {
  const specs = new Map()

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name)

    if (entry.isDirectory()) {
      for (const [target, source] of readSpecs(filename, base)) {
        specs.set(target, source)
      }
    } else if (SPEC.test(entry.name)) {
      const target = `./tests/${path.relative(base, filename).split(path.sep).join("/")}`
      specs.set(target, readFileSync(filename, "utf8"))
    }
  }

  return specs
}

if (!import.meta.vitest && process.argv[1] === fileURLToPath(import.meta.url)) {
  const document = new URL("../CONTRACTS.md", import.meta.url)
  const specs = readSpecs(fileURLToPath(new URL("../tests", import.meta.url)))
  const errors = checkContracts(
    readFileSync(document, "utf8"),
    specs,
    (target) => statSync(new URL(target, document), { throwIfNoEntry: false })?.isFile() === true,
  )

  if (errors.length > 0) {
    console.error(errors.join("\n"))
    process.exitCode = 1
  } else {
    console.log(`Contract matrices and ${specs.size} specs are consistent.`)
  }
}

if (import.meta.vitest) {
  const { it, expect } = import.meta.vitest

  const spec = "./tests/use/signal-argument.spec.tsx"
  const source = `
describe("component-render", () => {
  it("tracks reads", () => {})
})
`

  function matrix(cells = "Tracks reads", columns = "component-render") {
    return `
| Operation path | ${columns} |
| --- | ${columns.replace(COLUMN_CONTENT, "---")} |
| [\`use/signal-argument\`](${spec}) | ${cells} |
`
  }

  function check(markdown = matrix(), sources = new Map([[spec, source]])) {
    return checkContracts(markdown, sources, (target) => sources.has(target))
  }

  it("accepts covered cells, declared reuse, and inapplicable cells", () => {
    expect(
      check(
        matrix(
          "Tracks reads | See `component-render` for tracking | —",
          "component-render | keyed-callback | without-compiler",
        ),
      ),
    ).toStrictEqual([])
  })

  it("shares a row's spec and suites across tables", () => {
    const markdown = `${matrix()}\n${matrix("Reads current value", "standalone-call")}`
    const sources = new Map([
      [
        spec,
        `${source}
describe("standalone-call", () => {
  it("reads current value", () => {})
})`,
      ],
    ])

    expect(check(markdown, sources)).toStrictEqual([])
  })

  it("normalizes formatted column titles", () => {
    const sources = new Map([
      [spec, 'describe("use-reader-callback (use(reader))", () => { it("reads", () => {}) })'],
    ])

    expect(check(matrix("Reads", "use-reader-callback (`use(reader)`)"), sources)).toStrictEqual([])
  })

  it("allows an unlinked row only when every applicable cell declares reused evidence", () => {
    const markdown = `${matrix().trimEnd()}
| \`other-operation\` | Reuses \`use/signal-argument\` × \`component-render\` |
`

    expect(check(markdown)).toStrictEqual([])
  })

  it("rejects specs missing from the matrix even when mentioned in prose", () => {
    const orphan = "./tests/other.spec.tsx"
    const sources = new Map([
      [spec, source],
      [orphan, 'describe("component-render", () => { it("reads", () => {}) })'],
    ])

    expect(check(`${matrix()}\n[Extra information](${orphan})`, sources).join("\n")).toContain(
      "other.spec.tsx: spec has no operation row",
    )
  })

  it("rejects broken file links outside tables too", () => {
    expect(check(`${matrix()}\n[Guidelines](./missing.md)`).join("\n")).toContain(
      "Broken file link: ./missing.md",
    )
  })

  it("ignores external links and document anchors", () => {
    expect(check(`${matrix()}\n[Website](https://example.com) [Section](#section)`)).toStrictEqual(
      [],
    )
  })

  it("requires the operation path to match its spec", () => {
    expect(check(matrix().replace("`use/signal-argument`", "`use/other`")).join("\n")).toContain(
      "use/other must link to its matching",
    )
  })

  it("rejects two operations owning the same spec", () => {
    expect(check(`${matrix().trimEnd()}\n| [\`other\`](${spec}) | Reads |`).join("\n")).toContain(
      "linked by more than one operation",
    )
  })

  it("rejects a row linking to different specs across tables", () => {
    expect(
      check(`${matrix()}\n${matrix().replace(spec, "./tests/other.spec.tsx")}`).join("\n"),
    ).toContain("must use the same spec in every table")
  })

  it("rejects a covered cell without its suite", () => {
    expect(
      check(matrix("Tracks reads | Reads later", "component-render | event-handler")).join("\n"),
    ).toContain('event-handler needs describe "event-handler"')
  })

  it("rejects a suite title that does not match a column", () => {
    const sources = new Map([[spec, source.replace("component-render", "render")]])

    expect(check(matrix(), sources).join("\n")).toContain(
      'describe "render" has no matching matrix column',
    )
  })

  it("rejects a suite for an inapplicable cell", () => {
    expect(check(matrix("—")).join("\n")).toContain("exists for an inapplicable cell")
  })

  it("rejects empty, missing, partial, and undecided cells", () => {
    const errors = check(
      matrix(
        "Tracks | | 🚨 Missing | 🚨 Partial | ⚠️ Decision",
        "component-render | empty | missing | partial | decision",
      ),
    )

    expect(
      errors
        .filter((error) => error.endsWith("is unresolved"))
        .map((error) => error.split(" × ")[1]),
    ).toStrictEqual([
      "empty is unresolved",
      "missing is unresolved",
      "partial is unresolved",
      "decision is unresolved",
    ])
  })

  it("rejects a matrix row with the wrong number of cells", () => {
    expect(check(matrix("Tracks | Extra")).join("\n")).toContain(
      "matrix row does not match its header",
    )
  })

  it("rejects duplicate column titles", () => {
    expect(
      check(matrix("Tracks | Tracks", "component-render | component-render")).join("\n"),
    ).toContain("duplicate column title")
  })

  it("rejects a document without a matrix", () => {
    expect(check("# Contracts").join("\n")).toContain("no matrix rows found")
  })

  it("rejects duplicate suites", () => {
    expect(check(matrix(), new Map([[spec, `${source}\n${source}`]])).join("\n")).toContain(
      'duplicate describe "component-render"',
    )
  })

  it("rejects suites without tests", () => {
    expect(
      check(matrix(), new Map([[spec, 'describe("component-render", () => {})']])).join("\n"),
    ).toContain('describe "component-render" has no tests')
  })

  it("does not count a parameterization builder as a registered test", () => {
    const builder = 'describe("component-render", () => { it.each([1, 2]) })'

    expect(check(matrix(), new Map([[spec, builder]])).join("\n")).toContain(
      'describe "component-render" has no tests',
    )
  })

  it("rejects skipped tests as completed evidence", () => {
    expect(
      check(matrix(), new Map([[spec, source.replace('it("', 'it.skip("')]])).join("\n"),
    ).toContain("skipped, pending, or focused test")
  })

  it("rejects conditional test registration as guaranteed evidence", () => {
    // biome-ignore lint/security/noSecrets: fixture source for conditional test registration.
    const conditional = source.replace('it("', 'it.runIf(false)("')

    expect(check(matrix(), new Map([[spec, conditional]])).join("\n")).toContain(
      "skipped, pending, or focused test",
    )
  })

  it("rejects focused suites", () => {
    expect(
      check(matrix(), new Map([[spec, source.replace('describe("', 'describe.only("')]])).join(
        "\n",
      ),
    ).toContain("use a plain describe with a literal column title")
  })

  it("rejects tests outside a column suite", () => {
    expect(
      check(matrix(), new Map([[spec, `${source}\nit("unowned", () => {})`]])).join("\n"),
    ).toContain("tests must be inside a column's describe block")
  })

  it("rejects nested suites", () => {
    const nested =
      'describe("component-render", () => { describe("nested", () => { it("reads", () => {}) }) })'

    expect(check(matrix(), new Map([[spec, nested]])).join("\n")).toContain(
      "nested describe blocks do not represent matrix columns",
    )
  })

  it("parses TSX and parameterized tests while ignoring fixture strings and comments", () => {
    const fixture = `
const snippet = 'describe("fake", () => { it.skip("fake", () => {}) })'
// describe("also-fake", () => {})
describe("component-render", () => {
  it.each([1, 2])("renders %s", (value: number) => {
    const node = <p>{value}</p>
  })
})
`

    expect(check(matrix(), new Map([[spec, fixture]]))).toStrictEqual([])
  })

  it("reports invalid spec syntax", () => {
    expect(check(matrix(), new Map([[spec, "describe("]])).join("\n")).toContain(
      "cannot parse spec",
    )
  })
}
