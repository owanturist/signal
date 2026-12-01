import { keyed, mount } from "@owanturist/signal-dom"

it("rejects duplicate sibling identities", () => {
  const Item = () => <div />

  const App = () => (
    <div>
      {keyed(1, () => (
        <Item />
      ))}
      {keyed(1, () => (
        <Item />
      ))}
    </div>
  )

  expect(() => mount(<App />)).toThrow("Two siblings share the key 1.")
})
