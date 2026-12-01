import { mount, use } from "@owanturist/signal-dom"

it.each([new Error("request failed"), null, undefined])(
  "throws the exact reason %s without suspending",
  async (reason) => {
    const promise = Object.freeze(
      Object.assign(Promise.reject<string>(reason), { status: "rejected", reason }),
    )

    promise.catch(() => undefined)

    const Content = () => <p>{use(promise)}</p>

    await expect(async () => mount(<Content />)).rejects.toBe(reason)
  },
)
