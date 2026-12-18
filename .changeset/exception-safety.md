---
"@owanturist/signal": patch
---

Exceptions no longer break reactivity. Before, when a `batch` or `untracked` callback, a `write` transform, an `equals` function, or a derived getter threw, no effect in the app ran again, not even the ones unrelated to the failed write:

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
