import type { Monitor, ReadableSignal } from "@owanturist/signal"
import { type Context, use, useEffect, useEvent, useMemo, useRef } from "@owanturist/signal-dom"

const Ref = () => {
  useRef(0)

  return null
}

const Effect = () => {
  useEffect(() => undefined, [])

  return null
}

const Event = () => {
  useEvent(() => undefined)

  return null
}

const Memo = () => {
  useMemo(() => 1, [])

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

function readContext<TValue>(context: Context<TValue>): TValue {
  return use(context)
}

export { Effect, Event, Memo, Ref, readContext, readPromise, readReader, readSignal }
