import { Signal } from "@owanturist/signal"
import { use, useEffect } from "@owanturist/signal-dom"
import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("masks an enclosing effect's monitor when mounting a separate root", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(0)

  const App = () => {
    useEffect(() => {
      log.push("effect")

      const { unmount } = render(
        <p
          ref={() => {
            log.push(
              use((current) => current),
              use(source),
            )
          }}
        >
          ready
        </p>,
      )

      return unmount
    }, [])

    return null
  }

  const { act, unmount } = render(<App />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["effect", monitor, 0])

  act(() => {
    source.write(1)
  })

  expect(log).toStrictEqual(["effect", monitor, 0])

  unmount()

  expect(log).toStrictEqual(["effect", monitor, 0, monitor, 1])
})

it("keeps reads untracked on attach and detach", ({ monitor }) => {
  const log: Array<unknown> = []

  const source = Signal(1)

  const Content = () => {
    log.push("render")

    return (
      <p
        ref={() => {
          log.push(
            use((current) => current),
            use(source),
          )
        }}
      >
        ready
      </p>
    )
  }

  const { act, unmount } = render(<Content />)

  expect(screen.getByText("ready")).toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1])

  act(() => {
    source.write(2)
  })

  expect(log).toStrictEqual(["render", monitor, 1])

  unmount()

  expect(screen.queryByText("ready")).not.toBeInTheDocument()
  expect(log).toStrictEqual(["render", monitor, 1, monitor, 2])
})
