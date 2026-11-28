import { Signal } from "@owanturist/signal"
import { useRef } from "@owanturist/signal-dom"

function useCounter(initial = 0) {
  const count = useRef(() => Signal(initial))

  return {
    count,
    increment: () => count.write((value) => value + 1),
  }
}

function usePair() {
  return [useCounter(), useCounter()] as const
}

export { useCounter, usePair }
