import { mount, use } from "@owanturist/signal-dom"

import { deferred } from "../../../helpers"

it("reports the missing suspense boundary", () => {
  const value = deferred<string>()

  const Content = () => <p>{use(value.promise)}</p>

  expect(() => mount(<Content />)).toThrow("A component suspended without a SuspenseBoundary.")
})
