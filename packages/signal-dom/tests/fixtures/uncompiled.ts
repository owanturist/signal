import { component, useEffect, useRef } from "@owanturist/signal-dom"

const Ref = component(() => {
  useRef(0)

  return null
})

const Effect = component(() => {
  useEffect(() => undefined, [])

  return null
})

export { Effect, Ref }
