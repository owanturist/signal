import { type Monitor, Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

it("returns the current value", () => {
  const source = Signal(1)

  expect(use(source)).toBe(1)
  expectTypeOf(use(source)).toEqualTypeOf<number>()

  source.write(2)

  expect(use(source)).toBe(2)
})

it.for([{ value: undefined }, { value: null }, { value: "metadata" }])(
  "supplies the untracked monitor and ignores noncallable then metadata: $value",
  ({ value: then }, { monitor }) => {
    const log: Array<Monitor> = []

    const source = {
      then,
      read(current: Monitor) {
        log.push(current)

        return 42
      },
    }
    const value = use(source)

    expect(value).toBe(42)
    expectTypeOf(value).toEqualTypeOf<number>()
    expect(log).toStrictEqual([monitor])
  },
)
