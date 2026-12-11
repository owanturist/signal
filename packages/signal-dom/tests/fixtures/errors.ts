export const MISSING_USE_MONITOR_ERROR = new Error(
  'Call "use" synchronously during component rendering, a hook or ref callback, or a JSX event handler.',
)
export const RERENDER_UNMOUNTED_ROOT_ERROR = new Error(
  'Cannot call "rerender" on an unmounted root.',
)
export const UPDATE_LIMIT_ERROR = new Error(
  "The update limit was reached. Check for signal writes that repeatedly trigger renders, DOM updates, or effects.",
)
export const USE_IN_DOM_BINDING_ERROR = new Error(
  'Call "use" in the component body instead of a DOM property binding.',
)
export const USE_IN_LAZY_LOADER_ERROR = new Error(
  'Call "use" in the component body instead of a "lazy" loader.',
)
export const USE_IN_MEMO_COMPARATOR_ERROR = new Error(
  'Cannot call "use" inside a "memo" comparator.',
)
export const USE_IN_SIGNAL_READ_ERROR = new Error(
  'Do not call "use" inside the "read" method of a signal. Use the supplied monitor for signal reads.',
)
export const USE_MEMO_IN_MEMO_FACTORY_ERROR = new Error(
  'Cannot call "useMemo" inside a "useMemo" factory.',
)
export const USE_PROMISE_OUTSIDE_RENDER_ERROR = new Error(
  'Call "use(promise)" only while a component renders.',
)
export const USE_REF_IN_DOM_REF_ERROR = new Error(
  'Cannot call "useRef" inside a DOM "ref" callback.',
)
export const USE_REF_IN_EFFECT_CLEANUP_ERROR = new Error(
  'Cannot call "useRef" inside a "useEffect" cleanup.',
)
export const USE_REF_IN_EFFECT_LISTENER_ERROR = new Error(
  'Cannot call "useRef" inside a "useEffect" listener.',
)
export const USE_REF_IN_EVENT_CALLBACK_ERROR = new Error(
  'Cannot call "useRef" inside a "useEvent" callback.',
)
export const USE_REF_IN_EVENT_HANDLER_ERROR = new Error(
  'Cannot call "useRef" inside a JSX event handler.',
)
export const USE_REF_IN_MEMO_COMPARATOR_ERROR = new Error(
  'Cannot call "useRef" inside a "memo" comparator.',
)
export const USE_REF_IN_MEMO_FACTORY_ERROR = new Error(
  'Cannot call "useRef" inside a "useMemo" factory.',
)
export const USE_REF_IN_REF_INITIALIZER_ERROR = new Error(
  'Cannot call "useRef" inside a "useRef" initializer.',
)
export const USE_REF_IN_READER_ERROR = new Error(
  'Cannot call "useRef" inside a "use" reader callback.',
)
export const USE_REF_OUTSIDE_RENDER_ERROR = new Error(
  'Call "useRef" only while a component renders.',
)
