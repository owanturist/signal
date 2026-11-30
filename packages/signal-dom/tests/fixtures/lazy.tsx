import { useEffect, useRef } from "@owanturist/signal-dom"

const LazyContent = ({ log }: { log: Array<string> }) => {
  const label = useRef("lazy content")

  useEffect(() => {
    log.push("start")

    return () => {
      log.push("stop")
    }
  }, [log])

  return <p>{label}</p>
}

export default LazyContent
