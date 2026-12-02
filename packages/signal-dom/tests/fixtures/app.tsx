import { type Container, mount, use } from "@owanturist/signal-dom"

import { useCounter } from "./hooks"

const App = () => {
  const first = useCounter()
  const second = useCounter()

  return (
    <button
      type="button"
      onClick={first.increment}
      title={{ read: (monitor) => String(first.count.read(monitor)) }}
    >
      {use(first.count)}:{use(second.count)}
    </button>
  )
}

function createApp(container?: Container) {
  return mount(<App />, container)
}

const KeyProp = ({ key }: { key: { value: string } }) => <span>{key.value}</span>

function createKeyPropApp() {
  return mount(<KeyProp key={{ value: "ordinary prop" }} />)
}

// biome-ignore lint/performance/noBarrelFile: exercise optional helpers in the compiled bundle
export { act, snapshot } from "@owanturist/signal-dom"

export { createApp, createKeyPropApp }
