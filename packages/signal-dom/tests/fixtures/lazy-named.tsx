import LazyContent from "./lazy"

const NamedContent = ({ log }: { log: Array<string> }) => <LazyContent log={log} />

export { NamedContent }

export const version = 1
