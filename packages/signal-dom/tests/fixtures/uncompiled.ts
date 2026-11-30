import { useEffect, useRef } from "@owanturist/signal-dom"

const Ref = () => {
  useRef(0)

  return null
}

const Effect = () => {
  useEffect(() => undefined, [])

  return null
}

export { Effect, Ref }
