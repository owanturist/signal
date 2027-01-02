# @owanturist/signal

## 0.1.2

### Patch Changes

- [#1141](https://github.com/owanturist/signal/pull/1141) [`cf7bc00`](https://github.com/owanturist/signal/commit/cf7bc00ca6cd3bad06c8a31a0e0a606281325dc0) Thanks [@owanturist](https://github.com/owanturist)! - Minify the build with terser `^5.51.4` instead of `^5.51.2`.

- [#1126](https://github.com/owanturist/signal/pull/1126) [`1826dae`](https://github.com/owanturist/signal/commit/1826dae4fbbcd08b7acf519ba95e66b0cbd838c1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Build with tsdown `^0.23.8` instead of `^0.23.4`.

- [#1130](https://github.com/owanturist/signal/pull/1130) [`85f420d`](https://github.com/owanturist/signal/commit/85f420d143ec32447a7265b49e0addd584d677c5) Thanks [@owanturist](https://github.com/owanturist)! - Exceptions no longer break reactivity. Before, when a `batch` or `untracked` callback, a `write` transform, an `equals` function, or a derived getter threw, no effect in the app ran again, not even the ones unrelated to the failed write:
  
  ```ts
  const count = Signal(0)
  const name = Signal("a")
  
  effect((monitor) => console.log("count", count.read(monitor)))
  effect((monitor) => console.log("name", name.read(monitor)))
  
  try {
    batch(() => {
      count.write(1)
      throw new Error("boom")
    })
  } catch {}
  // before: logs nothing
  // after: logs "count 1", then the batch rethrows "boom"
  
  name.write("b")
  // before: logs nothing, no effect runs ever again
  // after: logs "name b"
  ```
  
  When an effect threw, the effects scheduled after it were skipped and never ran again:
  
  ```ts
  const count = Signal(0)
  
  effect((monitor) => {
    if (count.read(monitor) === 1) {
      throw new Error("boom")
    }
  })
  effect((monitor) => console.log(count.read(monitor)))
  
  try {
    count.write(1)
  } catch {}
  // before: logs nothing
  // after: logs 1, then the write rethrows "boom"
  
  count.write(2)
  // before: logs nothing, the second effect never runs again
  // after: logs 2
  ```
  
  Now every scheduled effect still runs, and then the first exception is rethrown to the caller while the later ones are dropped. `batch` is not transactional: the writes made before the exception are kept and their effects run, as `count 1` shows above.
  
  A derived signal whose getter throws rethrows the exception on every read until its sources change. The writer sees the exception only when an effect reading the derived throws:
  
  ```ts
  const text = Signal('{"a":1}')
  const parsed = Signal((monitor) => JSON.parse(text.read(monitor)))
  
  effect((monitor) => console.log(parsed.read(monitor)))
  
  try {
    text.write("{") // throws the SyntaxError, both before and after
  } catch {}
  
  text.write('{"a":2}')
  // before: logs nothing, no effect runs ever again
  // after: logs { a: 2 }
  ```

## 0.1.1

### Patch Changes

- [#1115](https://github.com/owanturist/signal/pull/1115) [`bddd1f8`](https://github.com/owanturist/signal/commit/bddd1f8bdd6bffc0adb0665f3f340f8c8d59c2f3) Thanks [@owanturist](https://github.com/owanturist)! - List the private `@owanturist/internals` helpers package in `devDependencies`. Its code is inlined into the build, so nothing changes for installs.

- [#1114](https://github.com/owanturist/signal/pull/1114) [`cce4c96`](https://github.com/owanturist/signal/commit/cce4c961eef54ec698f05ceb1e23f22ad05d0cf2) Thanks [@owanturist](https://github.com/owanturist)! - Add an internal `@owanturist/source` export condition used by the monorepo tooling. It has no effect unless a bundler explicitly enables that condition.

- [#1101](https://github.com/owanturist/signal/pull/1101) [`d37cfd8`](https://github.com/owanturist/signal/commit/d37cfd80a0b628aad218978fa3a42d8c99bbd099) Thanks [@owanturist](https://github.com/owanturist)! - Internal refactor to remove unsafe type assertions. No public API or behavior changes.

- [#1103](https://github.com/owanturist/signal/pull/1103) [`8d58f59`](https://github.com/owanturist/signal/commit/8d58f59715d3591e1028e9f2514be2151d74c877) Thanks [@owanturist](https://github.com/owanturist)! - Build with tsdown instead of tsup. The CommonJS bundles are smaller, and type-only exports are now declared with `export type` in the `.d.ts` files.

## 0.1.0

### Minor Changes

- [#1034](https://github.com/owanturist/signal/pull/1034) [`651127e`](https://github.com/owanturist/signal/commit/651127eaa563b99766a31e801797edbe1cbc6c51) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Initial release of `@owanturist/signal` package.
