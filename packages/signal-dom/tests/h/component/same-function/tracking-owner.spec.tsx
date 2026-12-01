import { Signal } from "@owanturist/signal"
import { act, mount, use } from "@owanturist/signal-dom"

import { text } from "../../../helpers"

it("updates the child without rendering the parent", () => {
  const count = Signal(0)
  const onParentRender = vi.fn()

  const Child = () => <div>{use(count)}</div>

  const App = () => {
    onParentRender()

    return (
      <div>
        <Child />
      </div>
    )
  }

  const root = mount(<App />)

  expect(text(root)).toBe("0")
  expect(onParentRender).toHaveBeenCalledOnce()

  act(root, () => {
    count.write(1)
  })
  expect(text(root)).toBe("1")
  expect(onParentRender).toHaveBeenCalledOnce()
})

it("renders the child once when both parent and child read the changed signal", () => {
  const count = Signal(0)
  const onChildRender = vi.fn()

  const Child = () => {
    onChildRender()

    return <span>{use(count)}</span>
  }

  const App = () => (
    <div>
      {use(count)}:<Child />
    </div>
  )

  const root = mount(<App />)

  expect(text(root)).toBe("0:0")
  expect(onChildRender).toHaveBeenCalledOnce()

  act(root, () => {
    count.write(1)
  })
  expect(text(root)).toBe("1:1")
  expect(onChildRender).toHaveBeenCalledTimes(2)
})
