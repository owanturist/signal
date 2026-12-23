// biome-ignore lint/nursery/noRedundantTypeConstituents: the intersection makes TS display the computed object instead of the alias
type Compute<Obj> = unknown & {
  [K in keyof Obj]: Obj[K]
}

export type { Compute }
