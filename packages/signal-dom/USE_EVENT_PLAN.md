# Implement `useEvent` in signal-dom

Add `useEvent(callback)` beside `useMemo` in `@owanturist/signal-dom`. A component can hand a function to a memoized child, DOM element, or timer once and have it use the latest committed props whenever it runs. Registration takes exactly one callback. One active registration returns the same function on every render.

```tsx
const SaveButton = memo(({ onSave }: { onSave: () => void }) => (
  <button type="button" onClick={onSave}>Save</button>
))

const Editor = ({ documentId }: { documentId: string }) => {
  const onSave = useEvent(() => save(documentId))
  return <SaveButton onSave={onSave} />
}
```

After `Editor` commits a new `documentId`, clicking the original button must save the new ID. `SaveButton` can skip that render because `onSave` retains its identity. A render that suspends before committing leaves the previous ID observable.

## Contract and test ownership

Start with the `use-event` row immediately after `use-memo` in **Execution contexts**, **Control flow**, and **Hook lifecycles**. It owns registration, compiler requirements, identity and publication. `use-event/invoke` owns calling the returned function. The `use-event-callback` column beside `use-memo-factory` specifies what each existing operation can do inside the callback. The `event-handler` column still describes the native JSX handler. Follow the marked cells and their evidence references when choosing suites. [Contract matrices](./CONTRACTS.md#execution-contexts) · [Test conventions](./TESTING.md)

Use `tests/use-event.spec.tsx` for registration and lifecycle and `tests/use-event/invoke.spec.tsx` for invocation. Add the `use-event-callback` suites to the existing operation specs that own signal, reader, promise, context and hook-registration behavior. For example, the check that `useMemo` rejects inside an event belongs to `tests/use-memo.spec.tsx`. The reverse check belongs to `tests/use-event.spec.tsx`. Put TypeScript assertions in the matching `component-render`, `standalone-call`, or `errors` suites. Each `describe` title must match a matrix column.

## Public API and compiler

1. Add the public signature and compiler-required stub to `src/hooks.ts`, export it from `src/index.ts`, and export the ID-taking implementation from `src/compiler-runtime.ts`. Infer the callback’s parameter tuple, return type and explicit `this` receiver. Cover zero and multiple arguments, a value result and a promise result. Check type rejection of a non-function, a missing argument and a dependency array. The regular public entry point called during a render without the transform must report the same compiler requirement as `useMemo`.
2. In `compiler/transform.ts`, add `useEvent` to `HOOK_ARITY` with arity one and `HOOK_ARGUMENT` with `"a callback"`. Compile a package import to the runtime helper with the generated ID followed by the original callback expression. Keep the `useMemo` dependency check specific to `useMemo`. Exercise missing and extra arguments in both diagnostic modes. Use source strings for invalid arities in compiler tests so that transforming the test module itself succeeds.
3. Update **both** `target` and `memberTarget`. Each currently singles out `useMemo` when a same-named call resolves outside the package. Preserve custom-hook scoping for existing local, imported and method hooks named `useEvent`. Verify the package’s named alias and namespace forms, a one-element spread, and development and production IDs. Extend `HOOK_IDS` in `tests/compiler/built-in-hooks.spec.tsx` and the excluded `tests/fixtures/uncompiled.ts` fixture.

## Slot and publication

Implement `useEvent` as a compiler-recognized hook with its own slot kind. Its storage works like a ref holding a stable function and a mutable callback. The runtime controls when the incoming callback becomes visible and which providers and monitor are available when it runs. An assignment during render can expose an abandoned update. An assignment in `useEffect` lets a replacement ref call the previous body.

1. In `src/compiled-hooks.ts` use `getHookOwner("useEvent")`, validate the single callback argument, then `identify(owner, "event", id)` and `owner.instance.claim(identity)`. Account for the generated ID when checking a dynamic JS spread that the compiler cannot count. Keep the slot beside the memo/ref/effect variants in `src/instance.ts`. Reuse the scope stack, duplicate-identity diagnostic and attempt slot map. The event needs a stable forwarding function and a committed callback/provider pair.
2. Allocate a forwarding function on the first claim of a lifetime. Stage the incoming callback and `attempt.context.providers` together in the render attempt. An existing slot must keep its committed pair throughout evaluation, reconciliation and rollback. An escaped first-attempt function with no committed callback must reject before invoking user code. A successful retry of an abandoned initial mount gets its own lifetime.
3. Publish only for a successful attempt. Trace `prepareComponent` in `src/reconcile.ts`, `Commit.finish()` in `src/commit.ts`, `Instance.commit()` and `Scheduler.publishRender()`. DOM application can still roll back before `Commit.finish()`. The scheduler publishes provider values and subscriptions, then runs refs, then ordinary commit callbacks, including effect initialization. An update appended only to `attempt.updates` arrives too late for a ref and can arrive after a child’s initial effect.
4. Publish the callback/provider pair after provider values publish and before refs attach. `Instance.commit()` can do this in its existing pre-ref subscription callback. On first attachment the function already works. On replacement a ref sees the incoming props and provider value, as does a child’s initial effect that calls the parent’s event.
5. On a committed branch skip, keyed removal or unmount, let the component drop its slot the same way it drops a retained ref value. The forwarding function closes over the small cell containing its last committed callback and provider environment. If a caller kept the function, it can still invoke that callback outside render. If nothing holds the function, the cell can be garbage-collected. Reactivation allocates a new cell. A saved old function never follows updates to the new registration.

## Calling the function

- Use a regular forwarding function. Call `assertOutsideRender` from `src/execution.ts` at entry, before consulting the committed callback or executing it. The guard follows the render stack across components and roots, including memo comparisons, binding evaluation, and render-time `.click()` dispatch that temporarily changes the current owner.
- Give `OwnerContext` in `src/owner.ts` a `use-event-callback` case. Run the synchronous invocation with `runWithProviders(committedProviders, ...)`, `runAsOwner("use-event-callback", ...)`, and `runWithMonitor(untrackedMonitor, ...)`. Read the callback from the closed-over cell. Use `Reflect.apply(callback, this, args)` so a detached call works and a native handler can receive the element as `this`. Return the result directly. The existing helpers restore the interrupted owner, providers and monitor in `finally`. Add the event-specific rejection in `getHookOwner` for every compiled stateful hook. The existing `getOwner("use(promise)")` guard must reject direct promise reads here.
- `use(signal)` reads the current value. A reader, including a nested reader, receives the untracked monitor. `use(Context)` and `.Provider` aliases read the registering component’s nearest provider at invocation time. Keep provider entries so later committed value changes are visible even if the component skipped rendering. Reads inside the event must create zero subscriptions for the registering component and for an effect that calls it.
- Return promises unchanged. A synchronous throw reaches the invoking caller and an async rejection stays on the returned promise. Apply the caller’s ordinary error handling, including effect or ref error routing where applicable. The event introduces no boundary routing or suspension of its own. An async callback may use the event context before its first `await`. A continuation or timer scheduled inside it has to invoke a live event function to enter that context again.

## Acceptance checks

| Scenario | Observable result |
| --- | --- |
| Capture the first function, change a prop from A to B, then let a timer or a memoized child call it. | Same function by `Object.is`, B returned, no callback work during either render. A write queued before the B commit still leaves A visible to an immediate call. |
| Call the function on initial ref attachment, then replace the ref while changing A to B. | The first attachment returns A. The replacement attachment returns B, before effects run. |
| Save the function, commit a branch that skips the hook, then re-enter the branch. Finally unmount. | The saved function keeps returning A. The reactivated branch supplies a different function returning B. After unmount each saved function still calls its own last committed body. |
| Register two events at distinct sites or in two instances. Reorder keyed items, remove one, then re-add it. | The correct function and latest closure follow each surviving key. Removal affects only its lifetime. A duplicate active identity in an unkeyed loop rejects. |
| Capture a function during a first render that suspends. Separately, suspend an update after a committed registration, then settle it. | The escaped first-attempt function never runs. Previously committed content can still use A while hidden. The retained function uses B after reveal. An attempted conditional omission takes effect only on successful commit. |
| Stage B, then fail DOM application before publication. | The saved function still calls A, including if an error boundary removes the component. |
| Call a saved event from an effect under a different provider, then call another event from inside it. Repeat with a caught throw. | Each callback sees its registering provider and the latest untracked signal value. On return and throw the outer provider and effect tracking resume. A write used only by either event causes no render or effect rerun. |
| Invoke directly during render and via synchronous JSX dispatch during another component’s render. Then invoke normally. | The first two calls throw before any callback side effect. The later call forwards the exact receiver, arguments and result. A normal JSX handler used without `useEvent` keeps its existing dispatch contract. |
| Invoke an async callback, read before and after `await`, and schedule a plain timer inside it. | The synchronous read works. Bare deferred `use` calls reject. A fresh invocation from a timer or continuation works. The original promise and rejection reason reach the caller unchanged. |

Once the behavior and its evidence land, link the operation rows to their new specs. Replace this feature’s `🚨 Missing` and `🚨 Partial` entries with verified outcomes or explicit references to the exact cells that prove them. The checker reports outstanding evidence during planning. Move the `useEvent` roadmap entry into the README beside **Memoized values and functions**, update the compiler list and contextual-read guidance, and add `useEvent` as a stable result in the signal-dom Biome override and matching README example.

Run these checks from the repository root.

```sh
pnpm --filter @owanturist/signal-dom exec vitest run
pnpm --filter @owanturist/signal-dom typecheck
pnpm check:contracts
pnpm check
```

## Implementation review feedback

- **Fix event lifetime when a ref synchronously rerenders the same root.** Render with an event returning `A`, skip registration on the next render, and call `rerender(root, …)` from the skipped render’s attaching ref to register an event returning `B`. The probe got the same function twice, and both calls returned `B`. `claim()` still reads the old slot map because the event body publishes before refs and the slot map changes afterward. Make incoming event registrations and removals visible to `claim()` in the pre-ref phase, after rollback is no longer possible. Cover this in the same-root `rerender` entry point and keep effect initialization after refs. [Event publication](./src/instance.ts#L318) · [Slot assignment](./src/instance.ts#L344) · [Slot lookup](./src/instance.ts#L378)
- **Preserve overloaded callback signatures.** `useEvent(echo)` where `echo` has `(value: string) => string` and `(value: number) => number` overloads exposes only the last overload. The probe failed typechecking on the string call and its result. Preserve both callable signatures in the public and compiled APIs. Add assertions for both calls and an invalid argument, while retaining the existing receiver and return-type checks. [Public signature](./src/hooks.ts#L53) · [Compiled signature](./src/compiled-hooks.ts#L63)
- **Specify which commit removal callbacks observe.** A reactive update changes a surviving parent’s event from `A` to `B` and removes a child that holds the event. The child’s ref detach and effect cleanup both see `A`, then a replacement ref on a retained node sees `B`. `Commit.finish()` disposes the child before event and provider publication. The contract currently sets the deadline at ref attachment. Record the intended removal behavior in the invocation matrix and add a test with the same event in both phases. [Removal order](./src/commit.ts#L65) · [Invocation contract](./CONTRACTS.md#execution-contexts)
- **Correct the compiler diagnostic for a second argument.** `useEvent(callback, [])` reports an “explicit identity.” Report that `useEvent` takes exactly one callback and keep the source location in both compiler modes. [Arity check](./compiler/transform.ts#L273) · [Diagnostic tests](./tests/compiler/built-in-hooks.spec.tsx#L213)

The staged implementation passed all 1,213 signal-dom tests, the package typecheck, and the contract checker. The focused probes above reproduced the lifetime, type, and removal observations.
