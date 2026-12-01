import type { Monitor, ReadableSignal } from "@owanturist/signal"
import { use, useEffect, useRef } from "@owanturist/signal-dom"

const Ref = () => {
  useRef(0)

  return null
}

const Effect = () => {
  useEffect(() => undefined, [])

  return null
}

function readSignal<TValue>(source: ReadableSignal<TValue>): TValue {
  return use(source)
}

function readReader<TValue>(reader: (monitor: Monitor) => TValue): TValue {
  return use(reader)
}

function readPromise<TValue>(promise: PromiseLike<TValue>): TValue {
  return use(promise)
}

export { Effect, Ref, readPromise, readReader, readSignal }
