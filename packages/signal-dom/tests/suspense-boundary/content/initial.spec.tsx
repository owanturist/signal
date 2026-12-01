import { SuspenseBoundary, act, mount, use } from "@owanturist/signal-dom"

import { deferred, text } from "../../helpers"

it("replaces the fallback snapshot with resolved content", async () => {
  const value = deferred<string>()

  const Content = () => <p>{use(value.promise)}</p>

  const root = mount(
    <SuspenseBoundary fallback={<p>loading</p>}>
      <Content />
    </SuspenseBoundary>,
  )

  expect(text(root)).toBe("loading")

  await act(root, async () => {
    value.resolve("ready")
    await value.promise
  })

  expect(text(root)).toBe("ready")

  root.unmount()
})
