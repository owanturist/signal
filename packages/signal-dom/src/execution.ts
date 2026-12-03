let rendering = false

function duringRender<TResult>(execute: () => TResult): TResult {
  const previous = rendering

  rendering = true

  try {
    return execute()
  } finally {
    rendering = previous
  }
}

function assertOutsideRender(caller: string): void {
  if (rendering) {
    throw new Error(`Cannot call "${caller}" while rendering.`)
  }
}

export { assertOutsideRender, duringRender }
