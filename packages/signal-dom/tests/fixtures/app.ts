import { type Container, component, div, mount, read } from "@owanturist/signal-dom"

import { useCounter } from "./hooks"

const App = component(() => {
  const first = useCounter()
  const second = useCounter()

  return div({}, [read(first.count), ":", read(second.count)])
})

function createApp(container?: Container) {
  return mount(App(), container)
}

export { createApp }
