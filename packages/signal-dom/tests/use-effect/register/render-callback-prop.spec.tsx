import { Signal } from "@owanturist/signal"
import { type Child, use, useEffect } from "@owanturist/signal-dom"

import { render } from "../../helpers"

it("owns the registered effect in the executing child", () => {
  const log: Array<string> = []

  const visible = Signal(true)

  const Content = ({ renderContent }: { renderContent: () => Child }) => renderContent()

  const App = () => {
    const renderContent = () => {
      useEffect(() => {
        log.push("start")

        return () => {
          log.push("stop")
        }
      }, [])

      return null
    }

    return use(visible) && <Content renderContent={renderContent} />
  }

  const { act } = render(<App />)

  expect(log).toStrictEqual(["start"])

  act(() => {
    visible.write(false)
  })

  expect(log).toStrictEqual(["start", "stop"])
})
