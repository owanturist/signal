import { mount } from "@owanturist/signal-dom"

import { Ref } from "../../fixtures/uncompiled"

it("reports the compiler requirement", () => {
  expect(() => mount(<Ref />)).toThrow("useRef requires the signal-dom hooks compiler.")
})
