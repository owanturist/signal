import { mount, use, useRef } from "@owanturist/signal-dom"

it.each([new Error("request failed"), null, undefined])(
  "throws the exact reason %s",
  async (reason) => {
    const promise = Object.assign(Promise.reject<string>(reason), {
      status: "rejected",
      reason,
    })

    promise.catch(() => undefined)

    const Content = () => {
      const value = useRef(() => use(promise))

      return <p>{value}</p>
    }

    await expect(async () => mount(<Content />)).rejects.toBe(reason)
  },
)
