import { keyed, memo, use, useEffect, useEvent, useMemo, useRef } from "@owanturist/signal-dom"

const action = () => "saved"
const useSave = () => {
  const event = useEvent(action)
  return event
}

const App = () => {
  const save = useEvent(action)
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A local event is called during render.
  save()
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: An event is called immediately.
  useEvent(action)()
  const alias = save
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: The local alias is the same event.
  alias.call(undefined)
  const fromHook = useSave()
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: This custom hook returns a useEvent callback.
  fromHook()
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A throw assertion invokes the event during render.
  expect(save).toThrow()
  useMemo(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A memo factory runs during render.
    return save()
  }, [])
  useRef(() => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A ref initializer runs during render.
    return save()
  })
  const read = () => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A named reader runs during render.
    return save()
  }
  const compute = () => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A named memo factory runs during render.
    return save()
  }
  const initialize = () => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A named ref initializer runs during render.
    return save()
  }
  use(read)
  useMemo(compute, [])
  useRef(initialize)
  keyed("one", () => {
    // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A keyed callback keeps its caller's render context.
    save?.()
  })
  useEffect(() => {
    use(() => save())
    const postCommit = fromHook
    postCommit()
  }, [fromHook])
  // biome-ignore lint/correctness/noNestedComponentDefinitions: The capitalized function is used only as an effect listener.
  const PostRender = () => {
    save.call(undefined)
  }
  const usePostRender = () => {
    save.apply(undefined)
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: The fixture also exercises a listener listed as a dependency.
  useEffect(PostRender, [PostRender])
  useEffect(usePostRender, [])
  setTimeout(() => save(), 0)
  return (
    <button
      type="button"
      onClick={save}
      ref={() => {
        alias()
      }}
    >
      Save
    </button>
  )
}

let invoke: () => string

const Owner = () => {
  invoke = useEvent(action)
  return null
}

// biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A local helper invokes the event when called from another component.
const call = () => invoke()
const Foreign = () => <p>{call()}</p>

const title = {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A native prop's signal reader executes during rendering.
  read: () => invoke(),
}
const Bound = () => <p title={title} />

const Compare = memo(App, () => {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A memo comparator executes during rendering.
  expect(invoke).toThrow()
  return true
})

function compare() {
  // biome-ignore lint/plugin/@owanturist/signal-dom/no-event-call-during-render: A named memo comparator runs during render.
  invoke()
  return true
}
const NamedCompare = memo(App, compare)

const Shadowed = () => {
  let save = useEvent(action)
  save = action
  save()
  return (
    <button type="button" onClick={() => invoke()}>
      Invoke
    </button>
  )
}

export { App, Bound, Compare, Foreign, NamedCompare, Owner, Shadowed }
