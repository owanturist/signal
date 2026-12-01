import { mount } from "@owanturist/signal-dom"

import { Effect } from "../../fixtures/uncompiled"

it("reports the compiler requirement", () => {
  expect(() => mount(<Effect />)).toThrow("useEffect requires the signal-dom hooks compiler.")
})
