import { mount, use } from "@owanturist/signal-dom"

it("throws the exact promise rejection reason", async () => {
  const failure = new Error("request failed")
  const promise = Object.assign(new Promise<string>(() => undefined), {
    status: "rejected",
    reason: failure,
  })

  const Content = ({ read }: { read: () => string }) => {
    const value = read()

    return <p>{value}</p>
  }

  const Parent = () => {
    const read = () => use(promise)

    return <Content read={read} />
  }

  await expect(async () => mount(<Parent />)).rejects.toBe(failure)
})
