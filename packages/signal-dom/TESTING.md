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
- Ensure callback assertions actually execute, using a log or call assertion outside the callback.
- Before removing overlapping tests, compare ownership, timing, identity, and lifecycle. Similar output or line coverage does not establish equivalent behavior.

## Test style

- Prefer logs for execution and lifecycle order. Define the log first, then a blank line before other constants. Separate component definitions with blank lines and leave a blank line before mounting.
- Prefer straight-line tests. Put scenario inputs and explicit expected values in `it.each` data. Use branches or loops only when that control flow is under test; split cases when parameterization obscures the scenario.
- Create native promises before assigning status metadata with `Object.assign(promise, fields)`, so the variable retains its promise type without a cast.
- Prefer inferred types. Add annotations only when needed for later values, empty initializers, API signatures, or explicit type checks.
- Inline callbacks unless their value or identity matters, or they are reused.
- Keep simulated application code representative of production: use `use` for contextual reads, `untracked` for explicit untracked reads, and supplied monitors in custom signal readers and ref initializers. Use the test-context monitor for test setup, reads in assertions, and monitor-identity checks.
- Use `expect` instead of diagnostic throws. Prefer combined matchers such as `toHaveBeenCalledExactlyOnceWith` over separate count and argument assertions.

## DOM interactions

- Prefer the DOM `render` helper. Call production mounting APIs directly when testing those APIs.
- Use `screen` queries by role and accessible name, label, or text; narrow with `within` when needed. Avoid CSS selectors and test IDs when meaningful queries exist.
- Assert DOM text with `expect(element).toHaveTextContent(...)`, rather than comparing `.textContent`. Prefer plain expected strings. For windowless documents, use exact Testing Library text queries. Native text reads remain appropriate in application code or lifecycle logs.
- Drive interactions from the test with awaited `userEvent` calls. Use native APIs or `fireEvent` when the scenario requires them, and make the reason clear.
- Inside simulated application code, use production APIs rather than testing helpers. For example, an effect that programmatically clicks a ref should call `untracked(ref)!.click()`.
- Create user-event instances and custom containers only where needed.
- Use root-scoped `act` for direct signal writes; await asynchronous actions. Do not add settling calls after awaited interactions that already settle the relevant updates.
- Call `act` only from test code outside component execution. Component bodies, hooks, refs, event handlers, timers, and promise continuations use ordinary application code.

Run `pnpm check:contracts` after changing contracts or tests. It checks matrix completeness, spec ownership, and column suite names. Review the assertions separately to confirm each declared behavior.
