# Testing

[CONTRACTS.md](./CONTRACTS.md) defines behavior and coverage. This guide defines test organization and style.

## Organization

- Use one spec per matrix row, linked from its operation path. A row shared across tables uses the same spec.
- Name each `describe` after its column title, with Markdown formatting removed. A block may contain one test. Omit blocks for uncovered cells, dashes, or cells that reuse evidence elsewhere.
- Name each test after the behavior it verifies. Avoid repeating the operation and context already identified by its file and `describe`.
- Follow the matrix-first workflow in [CONTRACTS.md](./CONTRACTS.md#making-changes). Reuse existing evidence before adding a test for an interaction already covered.

## Scope and assertions

- Verify one cell's responsibility per test. Use other APIs only as necessary setup or probes; leave their independent guarantees to their own tests.
- Multiple assertions and transitions may establish one responsibility. Split unrelated checks and remove unnecessary components, hooks, and setup.
- Assert the initial values immediately after mounting, then each relevant transition. Check unwanted work when relevant: extra renders, replaced nodes, stale subscriptions, or repeated cleanup.
- Ensure runtime callback assertions actually execute, using a log or call assertion outside the callback. Type assertions inside callbacks are checked by TypeScript without invoking them.
- Define expected Signal DOM and compiler diagnostics with their full messages in `UPPER_SNAKE_CASE` constants ending in `_ERROR`. Pass the constants to matchers such as `expect(run).toThrow(EXPECTED_ERROR)` and reuse them across assertions for the same diagnostic. Errors created by a test can stay inline or in local variables.
- Import existing expectations for common Signal DOM diagnostics from [`tests/fixtures/errors.ts`](./tests/fixtures/errors.ts).
- Before removing overlapping tests, compare ownership, timing, identity, and lifecycle. Similar output or line coverage does not establish equivalent behavior.

## Test style

- Prefer logs for execution and lifecycle order. Define the log first, then a blank line before other constants. Separate component definitions with blank lines and leave a blank line before mounting.
- Prefer straight-line tests. Put scenario inputs and explicit expected values in `it.each` data. Use branches or loops only when that control flow is under test; split cases when parameterization obscures the scenario.
- Create native promises before assigning status metadata with `Object.assign(promise, fields)`, so the variable retains its promise type without a cast.
- Prefer inferred types. Add annotations only when needed for later values, empty initializers, API signatures, or explicit type checks.
- Keep type tests in ordinary `.spec.ts` or `.spec.tsx` files so editor test tools can discover them. Verify public types with `expectTypeOf` and focused `@ts-expect-error` examples in the matching matrix suites, usually `public-types`. Run the package's `typecheck` as well as Vitest: type assertions are checked by TypeScript, not by runtime execution. Prefer concrete JSX examples for accepted and rejected props; use type assertions for exact signatures and relationships. Keep each test focused on one guarantee. Runtime tests may retain type assertions or `@ts-expect-error` for the behavior they exercise.
- Place `@ts-expect-error` immediately before the specific invalid prop, object member, or argument. Split expressions across lines so unrelated errors remain visible. When TypeScript reports an error on an opening JSX tag or an overload argument, place the directive there.
- Use valid typed inputs whenever they preserve the scenario, including `undefined` for optional prop removal. Keep `@ts-expect-error` only for intentional type rejection or runtime behavior that requires invalid input. An existing test value or an “untyped callers” comment does not justify a suppression; explain what distinct behavior needs that invalid value.
- Distinguish renderable `Node` values from `Element` descriptions (`NativeElement` or `ComponentElement`) and browser DOM objects. Use specific DOM types such as `HTMLInputElement`, or `globalThis.Element` when importing the library's `Element`. Use `ElementProps` to extract props rather than rebuilding them from internal types. Use `RefCallback` for callback-only refs and `Ref` when both callbacks and writable signals are accepted.
- Inline callbacks unless their value or identity matters, or they are reused.
- Use scoped `beforeEach`/`afterEach` hooks for test setup and cleanup, including restoring spies, timers, and environment variables. Reserve `onTestFinished` for reusable utilities.
- Keep simulated application code representative of production: use `use` for contextual reads, `untracked` for explicit untracked reads, and supplied monitors in custom signal readers. Use the test-context monitor for test setup, reads in assertions, and monitor-identity checks.
- Use `expect` instead of diagnostic throws. Prefer combined matchers such as `toHaveBeenCalledExactlyOnceWith` over separate count and argument assertions.

## DOM interactions

- Prefer the DOM `render` helper. Call production mounting APIs directly when testing those APIs.
- Use `await rerender(node)` from the render helper to supply new JSX to the same root.
- Query with `screen` by role and accessible name, label, or text. Use `within` when matches would collide or the nodes are outside `screen`'s scope, such as in a detached container or shadow root. Avoid CSS selectors and test IDs when meaningful queries exist.
- Assert DOM text with `expect(element).toHaveTextContent(...)`, rather than comparing `.textContent`. Prefer plain expected strings. For windowless documents, use exact Testing Library text queries. Native text reads remain appropriate in application code or lifecycle logs.
- Drive interactions from the test with awaited `userEvent` calls. Use native APIs or `fireEvent` when the scenario requires them, and make the reason clear.
- Inside simulated application code, use production APIs rather than testing helpers. For example, an effect that programmatically clicks a ref should call `untracked(ref)!.click()`.
- Create user-event instances and custom containers only where needed.
- Use `await act(() => ...)` from the render helper for direct signal writes. Use `await act()` to flush pending work without a callback. Do not add settling calls after awaited interactions that already settle the relevant updates.
- Call `act` only from test code outside component execution. Component bodies, hooks, refs, event handlers, timers, and promise continuations use ordinary application code.

Run `pnpm check:contracts` after changing contracts or tests. It checks matrix completeness, spec ownership, and column suite names. Review the assertions separately to confirm each declared behavior.

## Biome rules

The [lint contract matrix](./CONTRACTS.md#biome-lint-rules) links to the Biome specs by rule and execution context. The specs run the Biome CLI against TypeScript fixtures in temporary consumer projects. Each covered context has a matching `describe` block. The specs verify the line and severity of each expected diagnostic and check representative messages and source spans for every rule.

Put a rule-specific `biome-ignore` directly above each line that should produce a diagnostic. Leave the accepted examples unannotated. The suite runs the preset on the annotated sources and then checks each rule with the directives removed. It matches the diagnostic severity and line so a missing report, an unexpected report, or an ineffective suppression fails the suite.

```sh
pnpm test:run packages/signal-dom/tests/biome
```

`pnpm lint:signal-dom` runs the recommended preset on this package with Biome 2.6. It also runs through the workspace `pnpm lint` and `pnpm check` commands. For a runtime spec that deliberately triggers a rule, put a rule-specific `biome-ignore` immediately above the call or JSX item and explain what the test exercises.
