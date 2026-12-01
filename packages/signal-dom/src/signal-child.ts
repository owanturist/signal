import type { ReadableSignal } from "@owanturist/signal"

import type { Child } from "./node"
import { use } from "./use"

const SignalChild = ({ source }: { source: ReadableSignal<Child> }): Child => use(source)

export { SignalChild }
