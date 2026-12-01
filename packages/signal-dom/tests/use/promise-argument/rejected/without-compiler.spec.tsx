import { mount } from "@owanturist/signal-dom"

import { readPromise } from "../../../fixtures/uncompiled"

it("throws the exact reason without a transform", async () => {
  const failure = new Error("failed")
  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: failure,
  })

  const Content = () => readPromise(promise)

  await expect(async () => mount(<Content />)).rejects.toBe(failure)
})
