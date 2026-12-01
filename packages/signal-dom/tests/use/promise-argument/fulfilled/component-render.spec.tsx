import { SuspenseBoundary, use } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../../helpers"

it.each(["ready", 0, false, null, undefined])(
  "returns %s immediately without showing the fallback",
  (value) => {
    const log: Array<string> = []

    const promise = Object.freeze(
      Object.assign(Promise.resolve(value), { status: "fulfilled", value }),
    )

    const Fallback = () => {
      log.push("fallback")

      return <p>loading</p>
    }

    const Content = () => {
      log.push("content")

      return <p>{String(use(promise))}</p>
    }

    render(
      <SuspenseBoundary fallback={<Fallback />}>
        <Content />
      </SuspenseBoundary>,
    )

    expect(screen.getByText(String(value))).toBeInTheDocument()
    expect(screen.queryByText("loading")).not.toBeInTheDocument()
    expect(log).toStrictEqual(["content"])
  },
)
