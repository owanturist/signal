import { type Monitor, Signal } from "@owanturist/signal"
import { use } from "@owanturist/signal-dom"

it.for([{ value: undefined }, { value: null }, { value: "metadata" }])(
  "supplies the untracked monitor and ignores noncallable then metadata: $value",
  ({ value: then }, { monitor }) => {
    const first = Signal(1)
    const second = Signal(2)
    const sum = Object.assign((monitor: Monitor) => first.read(monitor) + second.read(monitor), {
      then,
    })

    expect(use((current) => current)).toBe(monitor)
    expect(use(sum)).toBe(3)
    expectTypeOf(use(sum)).toEqualTypeOf<number>()

    first.write(3)
    second.write(4)

    expect(use(sum)).toBe(7)
  },
)
