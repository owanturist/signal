import { type Component, lazy, memo } from "@owanturist/signal-dom"

interface Props {
  readonly label: string
}

export const Settings = lazy<Props>(() => Promise.resolve({ default: ({ label }) => label }))
export const Panel = memo<Component<Props>>(({ label }: Props) => label)
