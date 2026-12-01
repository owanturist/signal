import { use } from "@owanturist/signal-dom"

import { deferred } from "../../../helpers"

it("returns the promise unchanged without suspending or assigning status", () => {
  const value = deferred<string>()
  const result = use(() => value.promise)

  expect(result).toBe(value.promise)
  expectTypeOf(result).toEqualTypeOf<Promise<string>>()
  expect(result).not.toHaveProperty("status")
})
