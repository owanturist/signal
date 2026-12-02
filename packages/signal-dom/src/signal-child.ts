import type { ReadableSignal } from "@owanturist/signal"

import type { Component, Node } from "./node"
import { use } from "./use"

const SignalChild: Component<{ source: ReadableSignal<Node> }> = ({ source }) => use(source)

export { SignalChild }
