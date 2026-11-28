import { component, div, mount, read } from "@owanturist/ui"

import { useCounter } from "./hooks"

const App = component(() => {
  const first = useCounter()
  const second = useCounter()

  return div({}, [read(first.count), ":", read(second.count)])
})

function createApp() {
  return mount(App())
}

export { createApp }
