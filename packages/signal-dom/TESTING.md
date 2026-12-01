# Testing

[CONTRACTS.md](./CONTRACTS.md) defines behavior, coverage status, and spec paths. This document describes how to write and review the tests.

Run `pnpm check:contracts` to verify that local file links in `CONTRACTS.md` exist. CI runs this check when signal-dom files change.

## Focused assertions

Use one spec per matrix row, at the operation path linked in the first column. Group its tests in `describe` blocks named exactly after the column titles, without Markdown formatting. Rows shared across tables use the same spec. A block may contain one test; omit blocks for dashes, uncovered cells, and cells that only reuse another cell's evidence.

Each test verifies one matrix cell's responsibility. Other APIs may provide setup or act as probes for that responsibility; do not reassert their independent contracts. Rely on their owning cells for those checks.

Use multiple assertions or transitions when they establish that one responsibility. Split a test when its assertions belong to different cells. Include only the components, hooks, and setup needed to exercise the owning cell.

Name tests after the behavior verified by their matrix cell. Let the spec path identify the operation and the `describe` block identify the execution context; include those details in the test title only when needed to distinguish scenarios within the block.

Assert initial values immediately after mounting, then verify each relevant transition. Include work that must not happen: unnecessary renders, replaced DOM nodes, stale subscriptions, or repeated cleanup. Inspect assertions before treating an existing test as evidence; line coverage alone does not establish a behavioral contract.

Similar tests can protect different ownership, timing, or lifecycle behavior. Compare their circumstances and assertions before removing either as a duplicate.

## Test style

- Prefer logs for execution and lifecycle order. Define the log first, followed by a blank line, then other constants. Separate component definitions and leave a blank line before mounting.
- Prefer straight-line tests. Put scenario differences in `it.each` data instead of branches or loops in the test body, unless that control flow is itself under test.
- Inline callbacks unless their value or identity needs to be asserted, or they are used in more than one place.
- Use the monitor from test context when reading signals or checking supplied monitors. Keep explicit untracked-monitor assertions when untracked behavior is the contract under test.
- Use `expect` assertions instead of throwing diagnostic errors. Prefer combined matchers such as `toHaveBeenCalledExactlyOnceWith` over separate count and argument assertions.

## DOM interactions

Prefer the DOM `render` helper and its root-scoped `act` for direct signal writes. Tests of the production mounting API should call that API directly.

Use Testing Library's `screen` queries by role and accessible name, label, or text. Use `within` to narrow queries when needed. Avoid CSS selectors and test IDs when meaningful queries are available.

Create user-event instances and custom containers only in tests that need them. Await every user-event interaction, and avoid redundant settling calls when the awaited interaction already settles the relevant work.
