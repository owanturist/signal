import { type Container, mount, read } from "@owanturist/signal-dom"

import { useCounter } from "./hooks"

const App = () => {
  const first = useCounter()
  const second = useCounter()

  return (
    <button type="button" onClick={first.increment} title={first.count}>
      {read(first.count)}:{read(second.count)}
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

export { createApp, createKeyPropApp }
