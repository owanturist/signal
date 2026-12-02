// biome-ignore-all lint/style/noExcessiveLinesPerFile: Keep native event types and their documentation together.
/**
 * A native event whose currentTarget is the element receiving the handler.
 * target can be a descendant and retains the native EventTarget | null type.
 */
type DOMEvent<TElement extends Element, TEvent extends Event = Event> = TEvent & {
  /**
   * The element whose event handler is currently running, typed as that element.
   * Unlike `target`, which identifies where the event originated, `currentTarget`
   * identifies the element handling it. Clicking a span inside a button runs the
   * button's click handler with the button as `currentTarget` and the span as `target`.
   *
   * @example
   * ```tsx
   * <button onClick={(event) => {
   *   console.log(event.currentTarget) // the button
   *   console.log(event.target)        // the span, if clicked directly
   * }}>
   *   <span>Click me</span>
   * </button>
   * ```
   */
  readonly currentTarget: TElement
}

type EventHandler<TElement extends Element, TEvent extends Event = Event> = (
  this: TElement,
  event: DOMEvent<TElement, TEvent>,
) => void

interface EventNames {
  animationcancel: "AnimationCancel"
  animationend: "AnimationEnd"
  animationiteration: "AnimationIteration"
  animationstart: "AnimationStart"
  auxclick: "AuxClick"
  beforeinput: "BeforeInput"
  beforematch: "BeforeMatch"
  beforetoggle: "BeforeToggle"
  canplay: "CanPlay"
  canplaythrough: "CanPlayThrough"
  compositionend: "CompositionEnd"
  compositionstart: "CompositionStart"
  compositionupdate: "CompositionUpdate"
  contextlost: "ContextLost"
  contextmenu: "ContextMenu"
  contextrestored: "ContextRestored"
  cuechange: "CueChange"
  dblclick: "DoubleClick"
  dragend: "DragEnd"
  dragenter: "DragEnter"
  dragleave: "DragLeave"
  dragover: "DragOver"
  dragstart: "DragStart"
  durationchange: "DurationChange"
  focusin: "FocusIn"
  focusout: "FocusOut"
  formdata: "FormData"
  fullscreenchange: "FullscreenChange"
  fullscreenerror: "FullscreenError"
  gotpointercapture: "GotPointerCapture"
  keydown: "KeyDown"
  keypress: "KeyPress"
  keyup: "KeyUp"
  loadeddata: "LoadedData"
  loadedmetadata: "LoadedMetadata"
  loadstart: "LoadStart"
  lostpointercapture: "LostPointerCapture"
  mousedown: "MouseDown"
  mouseenter: "MouseEnter"
  mouseleave: "MouseLeave"
  mousemove: "MouseMove"
  mouseout: "MouseOut"
  mouseover: "MouseOver"
  mouseup: "MouseUp"
  pointercancel: "PointerCancel"
  pointerdown: "PointerDown"
  pointerenter: "PointerEnter"
  pointerleave: "PointerLeave"
  pointermove: "PointerMove"
  pointerout: "PointerOut"
  pointerover: "PointerOver"
  pointerrawupdate: "PointerRawUpdate"
  pointerup: "PointerUp"
  ratechange: "RateChange"
  scrollend: "ScrollEnd"
  securitypolicyviolation: "SecurityPolicyViolation"
  selectionchange: "SelectionChange"
  selectstart: "SelectStart"
  slotchange: "SlotChange"
  timeupdate: "TimeUpdate"
  touchcancel: "TouchCancel"
  touchend: "TouchEnd"
  touchmove: "TouchMove"
  touchstart: "TouchStart"
  transitioncancel: "TransitionCancel"
  transitionend: "TransitionEnd"
  transitionrun: "TransitionRun"
  transitionstart: "TransitionStart"
  volumechange: "VolumeChange"
  webkitanimationend: "WebkitAnimationEnd"
  webkitanimationiteration: "WebkitAnimationIteration"
  webkitanimationstart: "WebkitAnimationStart"
  webkittransitionend: "WebkitTransitionEnd"
}

type EventName<TName extends string> = TName extends keyof EventNames
  ? EventNames[TName]
  : Capitalize<TName>

/** Native handlers and their capture variants. Handlers are not signal bindings. */
type NativeEvents = ElementEventMap & GlobalEventHandlersEventMap

type NativeDOMAttributes<TElement extends Element> = {
  readonly [TName in keyof NativeEvents as
    | `on${EventName<TName>}`
    | `on${EventName<TName>}Capture`]?: EventHandler<TElement, NativeEvents[TName]>
}

/** Native event handlers with documented JSX names and native event types. */
interface DOMAttributes<TElement extends Element> extends NativeDOMAttributes<TElement> {
  /**
   * Runs when loading a resource is aborted.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/abort_event
   */
  readonly onAbort?: EventHandler<TElement, NativeEvents["abort"]>
  /**
   * Capture phase. Runs when loading a resource is aborted.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/abort_event
   */
  readonly onAbortCapture?: EventHandler<TElement, NativeEvents["abort"]>
  /**
   * Runs when a CSS animation is canceled before completion.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationcancel_event
   */
  readonly onAnimationCancel?: EventHandler<TElement, NativeEvents["animationcancel"]>
  /**
   * Capture phase. Runs when a CSS animation is canceled before completion.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationcancel_event
   */
  readonly onAnimationCancelCapture?: EventHandler<TElement, NativeEvents["animationcancel"]>
  /**
   * Runs when a CSS animation finishes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationend_event
   */
  readonly onAnimationEnd?: EventHandler<TElement, NativeEvents["animationend"]>
  /**
   * Capture phase. Runs when a CSS animation finishes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationend_event
   */
  readonly onAnimationEndCapture?: EventHandler<TElement, NativeEvents["animationend"]>
  /**
   * Runs when a CSS animation completes an iteration other than its last.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationiteration_event
   */
  readonly onAnimationIteration?: EventHandler<TElement, NativeEvents["animationiteration"]>
  /**
   * Capture phase. Runs when a CSS animation completes an iteration other than its last.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationiteration_event
   */
  readonly onAnimationIterationCapture?: EventHandler<TElement, NativeEvents["animationiteration"]>
  /**
   * Runs when a CSS animation starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationstart_event
   */
  readonly onAnimationStart?: EventHandler<TElement, NativeEvents["animationstart"]>
  /**
   * Capture phase. Runs when a CSS animation starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationstart_event
   */
  readonly onAnimationStartCapture?: EventHandler<TElement, NativeEvents["animationstart"]>
  /**
   * Runs when a non-primary pointing-device button is clicked.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/auxclick_event
   */
  readonly onAuxClick?: EventHandler<TElement, NativeEvents["auxclick"]>
  /**
   * Capture phase. Runs when a non-primary pointing-device button is clicked.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/auxclick_event
   */
  readonly onAuxClickCapture?: EventHandler<TElement, NativeEvents["auxclick"]>
  /**
   * Runs before a user edit changes editable content; canceling can prevent the edit.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/beforeinput_event
   */
  readonly onBeforeInput?: EventHandler<TElement, NativeEvents["beforeinput"]>
  /**
   * Capture phase. Runs before a user edit changes editable content; canceling can prevent the edit.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/beforeinput_event
   */
  readonly onBeforeInputCapture?: EventHandler<TElement, NativeEvents["beforeinput"]>
  /**
   * Runs before browser search or fragment navigation reveals hidden content.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/beforematch_event
   */
  readonly onBeforeMatch?: EventHandler<TElement, NativeEvents["beforematch"]>
  /**
   * Capture phase. Runs before browser search or fragment navigation reveals hidden content.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/beforematch_event
   */
  readonly onBeforeMatchCapture?: EventHandler<TElement, NativeEvents["beforematch"]>
  /**
   * Runs before a popover or dialog changes its open state.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/beforetoggle_event
   */
  readonly onBeforeToggle?: EventHandler<TElement, NativeEvents["beforetoggle"]>
  /**
   * Capture phase. Runs before a popover or dialog changes its open state.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/beforetoggle_event
   */
  readonly onBeforeToggleCapture?: EventHandler<TElement, NativeEvents["beforetoggle"]>
  /**
   * Runs when the element loses focus. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/blur_event
   */
  readonly onBlur?: EventHandler<TElement, NativeEvents["blur"]>
  /**
   * Capture phase. Runs when the element loses focus. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/blur_event
   */
  readonly onBlurCapture?: EventHandler<TElement, NativeEvents["blur"]>
  /**
   * Runs when the user requests dismissal, such as pressing Escape in a dialog.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLDialogElement/cancel_event
   */
  readonly onCancel?: EventHandler<TElement, NativeEvents["cancel"]>
  /**
   * Capture phase. Runs when the user requests dismissal, such as pressing Escape in a dialog.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLDialogElement/cancel_event
   */
  readonly onCancelCapture?: EventHandler<TElement, NativeEvents["cancel"]>
  /**
   * Runs when media can start playing but may need to buffer again.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/canplay_event
   */
  readonly onCanPlay?: EventHandler<TElement, NativeEvents["canplay"]>
  /**
   * Capture phase. Runs when media can start playing but may need to buffer again.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/canplay_event
   */
  readonly onCanPlayCapture?: EventHandler<TElement, NativeEvents["canplay"]>
  /**
   * Runs when the browser estimates that media can play through without buffering.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/canplaythrough_event
   */
  readonly onCanPlayThrough?: EventHandler<TElement, NativeEvents["canplaythrough"]>
  /**
   * Capture phase. Runs when the browser estimates that media can play through without buffering.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/canplaythrough_event
   */
  readonly onCanPlayThroughCapture?: EventHandler<TElement, NativeEvents["canplaythrough"]>
  /**
   * Runs when a user commits a changed control value.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/change_event
   */
  readonly onChange?: EventHandler<TElement, NativeEvents["change"]>
  /**
   * Capture phase. Runs when a user commits a changed control value.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/change_event
   */
  readonly onChangeCapture?: EventHandler<TElement, NativeEvents["change"]>
  /**
   * Runs when the element is activated, including by a pointer or keyboard.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/click_event
   */
  readonly onClick?: EventHandler<TElement, NativeEvents["click"]>
  /**
   * Capture phase. Runs when the element is activated, including by a pointer or keyboard.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/click_event
   */
  readonly onClickCapture?: EventHandler<TElement, NativeEvents["click"]>
  /**
   * Runs when a dialog finishes closing.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLDialogElement/close_event
   */
  readonly onClose?: EventHandler<TElement, NativeEvents["close"]>
  /**
   * Capture phase. Runs when a dialog finishes closing.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLDialogElement/close_event
   */
  readonly onCloseCapture?: EventHandler<TElement, NativeEvents["close"]>
  /**
   * Runs when an element receives a command from an associated control.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/command_event
   */
  readonly onCommand?: EventHandler<TElement, NativeEvents["command"]>
  /**
   * Capture phase. Runs when an element receives a command from an associated control.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/command_event
   */
  readonly onCommandCapture?: EventHandler<TElement, NativeEvents["command"]>
  /**
   * Runs when an input method finishes or cancels a text composition.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionend_event
   */
  readonly onCompositionEnd?: EventHandler<TElement, NativeEvents["compositionend"]>
  /**
   * Capture phase. Runs when an input method finishes or cancels a text composition.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionend_event
   */
  readonly onCompositionEndCapture?: EventHandler<TElement, NativeEvents["compositionend"]>
  /**
   * Runs when an input method starts a text composition.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionstart_event
   */
  readonly onCompositionStart?: EventHandler<TElement, NativeEvents["compositionstart"]>
  /**
   * Capture phase. Runs when an input method starts a text composition.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionstart_event
   */
  readonly onCompositionStartCapture?: EventHandler<TElement, NativeEvents["compositionstart"]>
  /**
   * Runs when the text being composed by an input method changes.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionupdate_event
   */
  readonly onCompositionUpdate?: EventHandler<TElement, NativeEvents["compositionupdate"]>
  /**
   * Capture phase. Runs when the text being composed by an input method changes.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/compositionupdate_event
   */
  readonly onCompositionUpdateCapture?: EventHandler<TElement, NativeEvents["compositionupdate"]>
  /**
   * Runs when a canvas rendering context is lost.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLCanvasElement/contextlost_event
   */
  readonly onContextLost?: EventHandler<TElement, NativeEvents["contextlost"]>
  /**
   * Capture phase. Runs when a canvas rendering context is lost.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLCanvasElement/contextlost_event
   */
  readonly onContextLostCapture?: EventHandler<TElement, NativeEvents["contextlost"]>
  /**
   * Runs when a context menu is requested; canceling can prevent the native menu.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/contextmenu_event
   */
  readonly onContextMenu?: EventHandler<TElement, NativeEvents["contextmenu"]>
  /**
   * Capture phase. Runs when a context menu is requested; canceling can prevent the native menu.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/contextmenu_event
   */
  readonly onContextMenuCapture?: EventHandler<TElement, NativeEvents["contextmenu"]>
  /**
   * Runs when a lost canvas rendering context is restored.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLCanvasElement/contextrestored_event
   */
  readonly onContextRestored?: EventHandler<TElement, NativeEvents["contextrestored"]>
  /**
   * Capture phase. Runs when a lost canvas rendering context is restored.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLCanvasElement/contextrestored_event
   */
  readonly onContextRestoredCapture?: EventHandler<TElement, NativeEvents["contextrestored"]>
  /**
   * Runs when a copy operation is requested. Clipboard data can be customized.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/copy_event
   */
  readonly onCopy?: EventHandler<TElement, NativeEvents["copy"]>
  /**
   * Capture phase. Runs when a copy operation is requested. Clipboard data can be customized.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/copy_event
   */
  readonly onCopyCapture?: EventHandler<TElement, NativeEvents["copy"]>
  /**
   * Runs when a text track’s active cues change.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLTrackElement/cuechange_event
   */
  readonly onCueChange?: EventHandler<TElement, NativeEvents["cuechange"]>
  /**
   * Capture phase. Runs when a text track’s active cues change.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLTrackElement/cuechange_event
   */
  readonly onCueChangeCapture?: EventHandler<TElement, NativeEvents["cuechange"]>
  /**
   * Runs when a cut operation is requested. Clipboard data can be customized.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/cut_event
   */
  readonly onCut?: EventHandler<TElement, NativeEvents["cut"]>
  /**
   * Capture phase. Runs when a cut operation is requested. Clipboard data can be customized.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/cut_event
   */
  readonly onCutCapture?: EventHandler<TElement, NativeEvents["cut"]>
  /**
   * Runs when the primary pointing-device button is double-clicked.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/dblclick_event
   */
  readonly onDoubleClick?: EventHandler<TElement, NativeEvents["dblclick"]>
  /**
   * Capture phase. Runs when the primary pointing-device button is double-clicked.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/dblclick_event
   */
  readonly onDoubleClickCapture?: EventHandler<TElement, NativeEvents["dblclick"]>
  /**
   * Runs repeatedly while an element or selection is being dragged.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/drag_event
   */
  readonly onDrag?: EventHandler<TElement, NativeEvents["drag"]>
  /**
   * Capture phase. Runs repeatedly while an element or selection is being dragged.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/drag_event
   */
  readonly onDragCapture?: EventHandler<TElement, NativeEvents["drag"]>
  /**
   * Runs when a drag operation ends, whether it succeeds or is canceled.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragend_event
   */
  readonly onDragEnd?: EventHandler<TElement, NativeEvents["dragend"]>
  /**
   * Capture phase. Runs when a drag operation ends, whether it succeeds or is canceled.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragend_event
   */
  readonly onDragEndCapture?: EventHandler<TElement, NativeEvents["dragend"]>
  /**
   * Runs when a dragged item enters this element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragenter_event
   */
  readonly onDragEnter?: EventHandler<TElement, NativeEvents["dragenter"]>
  /**
   * Capture phase. Runs when a dragged item enters this element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragenter_event
   */
  readonly onDragEnterCapture?: EventHandler<TElement, NativeEvents["dragenter"]>
  /**
   * Runs when a dragged item leaves this element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragleave_event
   */
  readonly onDragLeave?: EventHandler<TElement, NativeEvents["dragleave"]>
  /**
   * Capture phase. Runs when a dragged item leaves this element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragleave_event
   */
  readonly onDragLeaveCapture?: EventHandler<TElement, NativeEvents["dragleave"]>
  /**
   * Runs while a dragged item is over this element; cancel to allow a drop.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragover_event
   */
  readonly onDragOver?: EventHandler<TElement, NativeEvents["dragover"]>
  /**
   * Capture phase. Runs while a dragged item is over this element; cancel to allow a drop.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragover_event
   */
  readonly onDragOverCapture?: EventHandler<TElement, NativeEvents["dragover"]>
  /**
   * Runs when a drag operation begins; drag data can be configured.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragstart_event
   */
  readonly onDragStart?: EventHandler<TElement, NativeEvents["dragstart"]>
  /**
   * Capture phase. Runs when a drag operation begins; drag data can be configured.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/dragstart_event
   */
  readonly onDragStartCapture?: EventHandler<TElement, NativeEvents["dragstart"]>
  /**
   * Runs when a dragged item is dropped on an accepting target.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/drop_event
   */
  readonly onDrop?: EventHandler<TElement, NativeEvents["drop"]>
  /**
   * Capture phase. Runs when a dragged item is dropped on an accepting target.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/drop_event
   */
  readonly onDropCapture?: EventHandler<TElement, NativeEvents["drop"]>
  /**
   * Runs when the duration of a media resource changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/durationchange_event
   */
  readonly onDurationChange?: EventHandler<TElement, NativeEvents["durationchange"]>
  /**
   * Capture phase. Runs when the duration of a media resource changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/durationchange_event
   */
  readonly onDurationChangeCapture?: EventHandler<TElement, NativeEvents["durationchange"]>
  /**
   * Runs when a media element’s previously loaded resource becomes empty.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/emptied_event
   */
  readonly onEmptied?: EventHandler<TElement, NativeEvents["emptied"]>
  /**
   * Capture phase. Runs when a media element’s previously loaded resource becomes empty.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/emptied_event
   */
  readonly onEmptiedCapture?: EventHandler<TElement, NativeEvents["emptied"]>
  /**
   * Runs when media playback reaches its end.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/ended_event
   */
  readonly onEnded?: EventHandler<TElement, NativeEvents["ended"]>
  /**
   * Capture phase. Runs when media playback reaches its end.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/ended_event
   */
  readonly onEndedCapture?: EventHandler<TElement, NativeEvents["ended"]>
  /**
   * Runs when a resource cannot load or a media error occurs.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/error_event
   */
  readonly onError?: EventHandler<TElement, NativeEvents["error"]>
  /**
   * Capture phase. Runs when a resource cannot load or a media error occurs.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/error_event
   */
  readonly onErrorCapture?: EventHandler<TElement, NativeEvents["error"]>
  /**
   * Runs when the element gains focus. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/focus_event
   */
  readonly onFocus?: EventHandler<TElement, NativeEvents["focus"]>
  /**
   * Capture phase. Runs when the element gains focus. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/focus_event
   */
  readonly onFocusCapture?: EventHandler<TElement, NativeEvents["focus"]>
  /**
   * Runs when this element or a descendant gains focus. This event bubbles.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/focusin_event
   */
  readonly onFocusIn?: EventHandler<TElement, NativeEvents["focusin"]>
  /**
   * Capture phase. Runs when this element or a descendant gains focus. This event bubbles.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/focusin_event
   */
  readonly onFocusInCapture?: EventHandler<TElement, NativeEvents["focusin"]>
  /**
   * Runs when this element or a descendant loses focus. This event bubbles.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/focusout_event
   */
  readonly onFocusOut?: EventHandler<TElement, NativeEvents["focusout"]>
  /**
   * Capture phase. Runs when this element or a descendant loses focus. This event bubbles.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/focusout_event
   */
  readonly onFocusOutCapture?: EventHandler<TElement, NativeEvents["focusout"]>
  /**
   * Runs after the browser constructs a form’s submission data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLFormElement/formdata_event
   */
  readonly onFormData?: EventHandler<TElement, NativeEvents["formdata"]>
  /**
   * Capture phase. Runs after the browser constructs a form’s submission data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLFormElement/formdata_event
   */
  readonly onFormDataCapture?: EventHandler<TElement, NativeEvents["formdata"]>
  /**
   * Runs when an element enters or leaves fullscreen mode.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/fullscreenchange_event
   */
  readonly onFullscreenChange?: EventHandler<TElement, NativeEvents["fullscreenchange"]>
  /**
   * Capture phase. Runs when an element enters or leaves fullscreen mode.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/fullscreenchange_event
   */
  readonly onFullscreenChangeCapture?: EventHandler<TElement, NativeEvents["fullscreenchange"]>
  /**
   * Runs when a fullscreen request fails.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/fullscreenerror_event
   */
  readonly onFullscreenError?: EventHandler<TElement, NativeEvents["fullscreenerror"]>
  /**
   * Capture phase. Runs when a fullscreen request fails.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/fullscreenerror_event
   */
  readonly onFullscreenErrorCapture?: EventHandler<TElement, NativeEvents["fullscreenerror"]>
  /**
   * Runs when this element captures subsequent events for a pointer.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/gotpointercapture_event
   */
  readonly onGotPointerCapture?: EventHandler<TElement, NativeEvents["gotpointercapture"]>
  /**
   * Capture phase. Runs when this element captures subsequent events for a pointer.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/gotpointercapture_event
   */
  readonly onGotPointerCaptureCapture?: EventHandler<TElement, NativeEvents["gotpointercapture"]>
  /**
   * Runs when a user changes an input value or editable content.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/input_event
   */
  readonly onInput?: EventHandler<TElement, NativeEvents["input"]>
  /**
   * Capture phase. Runs when a user changes an input value or editable content.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/input_event
   */
  readonly onInputCapture?: EventHandler<TElement, NativeEvents["input"]>
  /**
   * Runs when a form control fails native constraint validation.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLInputElement/invalid_event
   */
  readonly onInvalid?: EventHandler<TElement, NativeEvents["invalid"]>
  /**
   * Capture phase. Runs when a form control fails native constraint validation.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLInputElement/invalid_event
   */
  readonly onInvalidCapture?: EventHandler<TElement, NativeEvents["invalid"]>
  /**
   * Runs when a key is pressed.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/keydown_event
   */
  readonly onKeyDown?: EventHandler<TElement, NativeEvents["keydown"]>
  /**
   * Capture phase. Runs when a key is pressed.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/keydown_event
   */
  readonly onKeyDownCapture?: EventHandler<TElement, NativeEvents["keydown"]>
  /**
   * Runs for legacy character-producing key presses. Prefer keydown or beforeinput.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/keypress_event
   */
  readonly onKeyPress?: EventHandler<TElement, NativeEvents["keypress"]>
  /**
   * Capture phase. Runs for legacy character-producing key presses. Prefer keydown or beforeinput.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/keypress_event
   */
  readonly onKeyPressCapture?: EventHandler<TElement, NativeEvents["keypress"]>
  /**
   * Runs when a key is released.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/keyup_event
   */
  readonly onKeyUp?: EventHandler<TElement, NativeEvents["keyup"]>
  /**
   * Capture phase. Runs when a key is released.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/keyup_event
   */
  readonly onKeyUpCapture?: EventHandler<TElement, NativeEvents["keyup"]>
  /**
   * Runs when a resource has successfully loaded.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/load_event
   */
  readonly onLoad?: EventHandler<TElement, NativeEvents["load"]>
  /**
   * Capture phase. Runs when a resource has successfully loaded.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/load_event
   */
  readonly onLoadCapture?: EventHandler<TElement, NativeEvents["load"]>
  /**
   * Runs when the current media frame is available.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/loadeddata_event
   */
  readonly onLoadedData?: EventHandler<TElement, NativeEvents["loadeddata"]>
  /**
   * Capture phase. Runs when the current media frame is available.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/loadeddata_event
   */
  readonly onLoadedDataCapture?: EventHandler<TElement, NativeEvents["loadeddata"]>
  /**
   * Runs when media metadata, such as duration and dimensions, is available.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/loadedmetadata_event
   */
  readonly onLoadedMetadata?: EventHandler<TElement, NativeEvents["loadedmetadata"]>
  /**
   * Capture phase. Runs when media metadata, such as duration and dimensions, is available.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/loadedmetadata_event
   */
  readonly onLoadedMetadataCapture?: EventHandler<TElement, NativeEvents["loadedmetadata"]>
  /**
   * Runs when loading a media resource starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/loadstart_event
   */
  readonly onLoadStart?: EventHandler<TElement, NativeEvents["loadstart"]>
  /**
   * Capture phase. Runs when loading a media resource starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/loadstart_event
   */
  readonly onLoadStartCapture?: EventHandler<TElement, NativeEvents["loadstart"]>
  /**
   * Runs when this element stops capturing a pointer.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/lostpointercapture_event
   */
  readonly onLostPointerCapture?: EventHandler<TElement, NativeEvents["lostpointercapture"]>
  /**
   * Capture phase. Runs when this element stops capturing a pointer.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/lostpointercapture_event
   */
  readonly onLostPointerCaptureCapture?: EventHandler<TElement, NativeEvents["lostpointercapture"]>
  /**
   * Runs when a pointing-device button is pressed over the element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mousedown_event
   */
  readonly onMouseDown?: EventHandler<TElement, NativeEvents["mousedown"]>
  /**
   * Capture phase. Runs when a pointing-device button is pressed over the element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mousedown_event
   */
  readonly onMouseDownCapture?: EventHandler<TElement, NativeEvents["mousedown"]>
  /**
   * Runs when the pointer enters the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseenter_event
   */
  readonly onMouseEnter?: EventHandler<TElement, NativeEvents["mouseenter"]>
  /**
   * Capture phase. Runs when the pointer enters the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseenter_event
   */
  readonly onMouseEnterCapture?: EventHandler<TElement, NativeEvents["mouseenter"]>
  /**
   * Runs when the pointer leaves the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseleave_event
   */
  readonly onMouseLeave?: EventHandler<TElement, NativeEvents["mouseleave"]>
  /**
   * Capture phase. Runs when the pointer leaves the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseleave_event
   */
  readonly onMouseLeaveCapture?: EventHandler<TElement, NativeEvents["mouseleave"]>
  /**
   * Runs when the pointer moves over the element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mousemove_event
   */
  readonly onMouseMove?: EventHandler<TElement, NativeEvents["mousemove"]>
  /**
   * Capture phase. Runs when the pointer moves over the element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mousemove_event
   */
  readonly onMouseMoveCapture?: EventHandler<TElement, NativeEvents["mousemove"]>
  /**
   * Runs when the pointer leaves the element or enters a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseout_event
   */
  readonly onMouseOut?: EventHandler<TElement, NativeEvents["mouseout"]>
  /**
   * Capture phase. Runs when the pointer leaves the element or enters a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseout_event
   */
  readonly onMouseOutCapture?: EventHandler<TElement, NativeEvents["mouseout"]>
  /**
   * Runs when the pointer enters the element or a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseover_event
   */
  readonly onMouseOver?: EventHandler<TElement, NativeEvents["mouseover"]>
  /**
   * Capture phase. Runs when the pointer enters the element or a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseover_event
   */
  readonly onMouseOverCapture?: EventHandler<TElement, NativeEvents["mouseover"]>
  /**
   * Runs when a pointing-device button is released over the element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseup_event
   */
  readonly onMouseUp?: EventHandler<TElement, NativeEvents["mouseup"]>
  /**
   * Capture phase. Runs when a pointing-device button is released over the element.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/mouseup_event
   */
  readonly onMouseUpCapture?: EventHandler<TElement, NativeEvents["mouseup"]>
  /**
   * Runs when a paste operation is requested. Clipboard data can be inspected.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/paste_event
   */
  readonly onPaste?: EventHandler<TElement, NativeEvents["paste"]>
  /**
   * Capture phase. Runs when a paste operation is requested. Clipboard data can be inspected.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/paste_event
   */
  readonly onPasteCapture?: EventHandler<TElement, NativeEvents["paste"]>
  /**
   * Runs when media playback is paused.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/pause_event
   */
  readonly onPause?: EventHandler<TElement, NativeEvents["pause"]>
  /**
   * Capture phase. Runs when media playback is paused.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/pause_event
   */
  readonly onPauseCapture?: EventHandler<TElement, NativeEvents["pause"]>
  /**
   * Runs when media playback is requested and the paused state ends.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/play_event
   */
  readonly onPlay?: EventHandler<TElement, NativeEvents["play"]>
  /**
   * Capture phase. Runs when media playback is requested and the paused state ends.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/play_event
   */
  readonly onPlayCapture?: EventHandler<TElement, NativeEvents["play"]>
  /**
   * Runs when media playback starts or resumes after waiting for data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/playing_event
   */
  readonly onPlaying?: EventHandler<TElement, NativeEvents["playing"]>
  /**
   * Capture phase. Runs when media playback starts or resumes after waiting for data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/playing_event
   */
  readonly onPlayingCapture?: EventHandler<TElement, NativeEvents["playing"]>
  /**
   * Runs when the browser cancels a pointer interaction.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointercancel_event
   */
  readonly onPointerCancel?: EventHandler<TElement, NativeEvents["pointercancel"]>
  /**
   * Capture phase. Runs when the browser cancels a pointer interaction.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointercancel_event
   */
  readonly onPointerCancelCapture?: EventHandler<TElement, NativeEvents["pointercancel"]>
  /**
   * Runs when a pointer becomes active, such as a touch or button press.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerdown_event
   */
  readonly onPointerDown?: EventHandler<TElement, NativeEvents["pointerdown"]>
  /**
   * Capture phase. Runs when a pointer becomes active, such as a touch or button press.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerdown_event
   */
  readonly onPointerDownCapture?: EventHandler<TElement, NativeEvents["pointerdown"]>
  /**
   * Runs when a pointer enters the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerenter_event
   */
  readonly onPointerEnter?: EventHandler<TElement, NativeEvents["pointerenter"]>
  /**
   * Capture phase. Runs when a pointer enters the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerenter_event
   */
  readonly onPointerEnterCapture?: EventHandler<TElement, NativeEvents["pointerenter"]>
  /**
   * Runs when a pointer leaves the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerleave_event
   */
  readonly onPointerLeave?: EventHandler<TElement, NativeEvents["pointerleave"]>
  /**
   * Capture phase. Runs when a pointer leaves the element. This event does not bubble.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerleave_event
   */
  readonly onPointerLeaveCapture?: EventHandler<TElement, NativeEvents["pointerleave"]>
  /**
   * Runs when a pointer changes position or other pointer properties.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointermove_event
   */
  readonly onPointerMove?: EventHandler<TElement, NativeEvents["pointermove"]>
  /**
   * Capture phase. Runs when a pointer changes position or other pointer properties.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointermove_event
   */
  readonly onPointerMoveCapture?: EventHandler<TElement, NativeEvents["pointermove"]>
  /**
   * Runs when a pointer leaves an element or enters a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerout_event
   */
  readonly onPointerOut?: EventHandler<TElement, NativeEvents["pointerout"]>
  /**
   * Capture phase. Runs when a pointer leaves an element or enters a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerout_event
   */
  readonly onPointerOutCapture?: EventHandler<TElement, NativeEvents["pointerout"]>
  /**
   * Runs when a pointer enters the element or a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerover_event
   */
  readonly onPointerOver?: EventHandler<TElement, NativeEvents["pointerover"]>
  /**
   * Capture phase. Runs when a pointer enters the element or a descendant. This event bubbles.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerover_event
   */
  readonly onPointerOverCapture?: EventHandler<TElement, NativeEvents["pointerover"]>
  /**
   * Runs for high-frequency pointer updates before normal pointermove processing.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerrawupdate_event
   */
  readonly onPointerRawUpdate?: EventHandler<TElement, NativeEvents["pointerrawupdate"]>
  /**
   * Capture phase. Runs for high-frequency pointer updates before normal pointermove processing.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerrawupdate_event
   */
  readonly onPointerRawUpdateCapture?: EventHandler<TElement, NativeEvents["pointerrawupdate"]>
  /**
   * Runs when a pointer is no longer active, such as a touch ending.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerup_event
   */
  readonly onPointerUp?: EventHandler<TElement, NativeEvents["pointerup"]>
  /**
   * Capture phase. Runs when a pointer is no longer active, such as a touch ending.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/pointerup_event
   */
  readonly onPointerUpCapture?: EventHandler<TElement, NativeEvents["pointerup"]>
  /**
   * Runs periodically while a media resource is being loaded.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/progress_event
   */
  readonly onProgress?: EventHandler<TElement, NativeEvents["progress"]>
  /**
   * Capture phase. Runs periodically while a media resource is being loaded.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/progress_event
   */
  readonly onProgressCapture?: EventHandler<TElement, NativeEvents["progress"]>
  /**
   * Runs when the media playback rate changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/ratechange_event
   */
  readonly onRateChange?: EventHandler<TElement, NativeEvents["ratechange"]>
  /**
   * Capture phase. Runs when the media playback rate changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/ratechange_event
   */
  readonly onRateChangeCapture?: EventHandler<TElement, NativeEvents["ratechange"]>
  /**
   * Runs when a form is reset; canceling prevents the native reset.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLFormElement/reset_event
   */
  readonly onReset?: EventHandler<TElement, NativeEvents["reset"]>
  /**
   * Capture phase. Runs when a form is reset; canceling prevents the native reset.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLFormElement/reset_event
   */
  readonly onResetCapture?: EventHandler<TElement, NativeEvents["reset"]>
  /**
   * Runs when a video’s intrinsic dimensions change.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLVideoElement/resize_event
   */
  readonly onResize?: EventHandler<TElement, NativeEvents["resize"]>
  /**
   * Capture phase. Runs when a video’s intrinsic dimensions change.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLVideoElement/resize_event
   */
  readonly onResizeCapture?: EventHandler<TElement, NativeEvents["resize"]>
  /**
   * Runs when the element’s scroll position changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/scroll_event
   */
  readonly onScroll?: EventHandler<TElement, NativeEvents["scroll"]>
  /**
   * Capture phase. Runs when the element’s scroll position changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/scroll_event
   */
  readonly onScrollCapture?: EventHandler<TElement, NativeEvents["scroll"]>
  /**
   * Runs when scrolling and any associated gestures have finished.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/scrollend_event
   */
  readonly onScrollEnd?: EventHandler<TElement, NativeEvents["scrollend"]>
  /**
   * Capture phase. Runs when scrolling and any associated gestures have finished.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/scrollend_event
   */
  readonly onScrollEndCapture?: EventHandler<TElement, NativeEvents["scrollend"]>
  /**
   * Runs when the document’s Content Security Policy is violated.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/securitypolicyviolation_event
   */
  readonly onSecurityPolicyViolation?: EventHandler<
    TElement,
    NativeEvents["securitypolicyviolation"]
  >
  /**
   * Capture phase. Runs when the document’s Content Security Policy is violated.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/securitypolicyviolation_event
   */
  readonly onSecurityPolicyViolationCapture?: EventHandler<
    TElement,
    NativeEvents["securitypolicyviolation"]
  >
  /**
   * Runs when a media seek operation finishes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/seeked_event
   */
  readonly onSeeked?: EventHandler<TElement, NativeEvents["seeked"]>
  /**
   * Capture phase. Runs when a media seek operation finishes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/seeked_event
   */
  readonly onSeekedCapture?: EventHandler<TElement, NativeEvents["seeked"]>
  /**
   * Runs when a media seek operation starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/seeking_event
   */
  readonly onSeeking?: EventHandler<TElement, NativeEvents["seeking"]>
  /**
   * Capture phase. Runs when a media seek operation starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/seeking_event
   */
  readonly onSeekingCapture?: EventHandler<TElement, NativeEvents["seeking"]>
  /**
   * Runs when text is selected in an input or textarea.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLInputElement/select_event
   */
  readonly onSelect?: EventHandler<TElement, NativeEvents["select"]>
  /**
   * Capture phase. Runs when text is selected in an input or textarea.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLInputElement/select_event
   */
  readonly onSelectCapture?: EventHandler<TElement, NativeEvents["select"]>
  /**
   * Runs when a text selection changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/selectionchange_event
   */
  readonly onSelectionChange?: EventHandler<TElement, NativeEvents["selectionchange"]>
  /**
   * Capture phase. Runs when a text selection changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Document/selectionchange_event
   */
  readonly onSelectionChangeCapture?: EventHandler<TElement, NativeEvents["selectionchange"]>
  /**
   * Runs when a selection starts; canceling can prevent selection.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Node/selectstart_event
   */
  readonly onSelectStart?: EventHandler<TElement, NativeEvents["selectstart"]>
  /**
   * Capture phase. Runs when a selection starts; canceling can prevent selection.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Node/selectstart_event
   */
  readonly onSelectStartCapture?: EventHandler<TElement, NativeEvents["selectstart"]>
  /**
   * Runs when the nodes assigned to a shadow-DOM slot change.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLSlotElement/slotchange_event
   */
  readonly onSlotChange?: EventHandler<TElement, NativeEvents["slotchange"]>
  /**
   * Capture phase. Runs when the nodes assigned to a shadow-DOM slot change.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLSlotElement/slotchange_event
   */
  readonly onSlotChangeCapture?: EventHandler<TElement, NativeEvents["slotchange"]>
  /**
   * Runs when media loading unexpectedly stops receiving data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/stalled_event
   */
  readonly onStalled?: EventHandler<TElement, NativeEvents["stalled"]>
  /**
   * Capture phase. Runs when media loading unexpectedly stops receiving data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/stalled_event
   */
  readonly onStalledCapture?: EventHandler<TElement, NativeEvents["stalled"]>
  /**
   * Runs when a form is submitted; canceling prevents native submission.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLFormElement/submit_event
   */
  readonly onSubmit?: EventHandler<TElement, NativeEvents["submit"]>
  /**
   * Capture phase. Runs when a form is submitted; canceling prevents native submission.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLFormElement/submit_event
   */
  readonly onSubmitCapture?: EventHandler<TElement, NativeEvents["submit"]>
  /**
   * Runs when the browser intentionally pauses loading a media resource.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/suspend_event
   */
  readonly onSuspend?: EventHandler<TElement, NativeEvents["suspend"]>
  /**
   * Capture phase. Runs when the browser intentionally pauses loading a media resource.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/suspend_event
   */
  readonly onSuspendCapture?: EventHandler<TElement, NativeEvents["suspend"]>
  /**
   * Runs when the media playback position changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/timeupdate_event
   */
  readonly onTimeUpdate?: EventHandler<TElement, NativeEvents["timeupdate"]>
  /**
   * Capture phase. Runs when the media playback position changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/timeupdate_event
   */
  readonly onTimeUpdateCapture?: EventHandler<TElement, NativeEvents["timeupdate"]>
  /**
   * Runs after a popover, dialog, or details element changes its open state.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/toggle_event
   */
  readonly onToggle?: EventHandler<TElement, NativeEvents["toggle"]>
  /**
   * Capture phase. Runs after a popover, dialog, or details element changes its open state.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLElement/toggle_event
   */
  readonly onToggleCapture?: EventHandler<TElement, NativeEvents["toggle"]>
  /**
   * Runs when the browser interrupts a touch interaction.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchcancel_event
   */
  readonly onTouchCancel?: EventHandler<TElement, NativeEvents["touchcancel"]>
  /**
   * Capture phase. Runs when the browser interrupts a touch interaction.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchcancel_event
   */
  readonly onTouchCancelCapture?: EventHandler<TElement, NativeEvents["touchcancel"]>
  /**
   * Runs when a touch point is removed.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchend_event
   */
  readonly onTouchEnd?: EventHandler<TElement, NativeEvents["touchend"]>
  /**
   * Capture phase. Runs when a touch point is removed.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchend_event
   */
  readonly onTouchEndCapture?: EventHandler<TElement, NativeEvents["touchend"]>
  /**
   * Runs when a touch point moves.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchmove_event
   */
  readonly onTouchMove?: EventHandler<TElement, NativeEvents["touchmove"]>
  /**
   * Capture phase. Runs when a touch point moves.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchmove_event
   */
  readonly onTouchMoveCapture?: EventHandler<TElement, NativeEvents["touchmove"]>
  /**
   * Runs when a touch point is placed on the surface.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchstart_event
   */
  readonly onTouchStart?: EventHandler<TElement, NativeEvents["touchstart"]>
  /**
   * Capture phase. Runs when a touch point is placed on the surface.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/touchstart_event
   */
  readonly onTouchStartCapture?: EventHandler<TElement, NativeEvents["touchstart"]>
  /**
   * Runs when a CSS transition is canceled before completion.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitioncancel_event
   */
  readonly onTransitionCancel?: EventHandler<TElement, NativeEvents["transitioncancel"]>
  /**
   * Capture phase. Runs when a CSS transition is canceled before completion.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitioncancel_event
   */
  readonly onTransitionCancelCapture?: EventHandler<TElement, NativeEvents["transitioncancel"]>
  /**
   * Runs when a CSS transition finishes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionend_event
   */
  readonly onTransitionEnd?: EventHandler<TElement, NativeEvents["transitionend"]>
  /**
   * Capture phase. Runs when a CSS transition finishes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionend_event
   */
  readonly onTransitionEndCapture?: EventHandler<TElement, NativeEvents["transitionend"]>
  /**
   * Runs when a CSS transition is created, before any delay elapses.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionrun_event
   */
  readonly onTransitionRun?: EventHandler<TElement, NativeEvents["transitionrun"]>
  /**
   * Capture phase. Runs when a CSS transition is created, before any delay elapses.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionrun_event
   */
  readonly onTransitionRunCapture?: EventHandler<TElement, NativeEvents["transitionrun"]>
  /**
   * Runs when a CSS transition’s delay ends and the transition starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionstart_event
   */
  readonly onTransitionStart?: EventHandler<TElement, NativeEvents["transitionstart"]>
  /**
   * Capture phase. Runs when a CSS transition’s delay ends and the transition starts.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionstart_event
   */
  readonly onTransitionStartCapture?: EventHandler<TElement, NativeEvents["transitionstart"]>
  /**
   * Runs when media volume or mute state changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/volumechange_event
   */
  readonly onVolumeChange?: EventHandler<TElement, NativeEvents["volumechange"]>
  /**
   * Capture phase. Runs when media volume or mute state changes.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/volumechange_event
   */
  readonly onVolumeChangeCapture?: EventHandler<TElement, NativeEvents["volumechange"]>
  /**
   * Runs when media playback pauses while waiting for more data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/waiting_event
   */
  readonly onWaiting?: EventHandler<TElement, NativeEvents["waiting"]>
  /**
   * Capture phase. Runs when media playback pauses while waiting for more data.
   *
   * @see https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/waiting_event
   */
  readonly onWaitingCapture?: EventHandler<TElement, NativeEvents["waiting"]>
  /**
   * Legacy prefixed animationend event. Prefer onAnimationEnd.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationend_event
   */
  readonly onWebkitAnimationEnd?: EventHandler<TElement, NativeEvents["webkitanimationend"]>
  /**
   * Capture phase. Legacy prefixed animationend event. Prefer onAnimationEnd.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationend_event
   */
  readonly onWebkitAnimationEndCapture?: EventHandler<TElement, NativeEvents["webkitanimationend"]>
  /**
   * Legacy prefixed animationiteration event. Prefer onAnimationIteration.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationiteration_event
   */
  readonly onWebkitAnimationIteration?: EventHandler<
    TElement,
    NativeEvents["webkitanimationiteration"]
  >
  /**
   * Capture phase. Legacy prefixed animationiteration event. Prefer onAnimationIteration.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationiteration_event
   */
  readonly onWebkitAnimationIterationCapture?: EventHandler<
    TElement,
    NativeEvents["webkitanimationiteration"]
  >
  /**
   * Legacy prefixed animationstart event. Prefer onAnimationStart.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationstart_event
   */
  readonly onWebkitAnimationStart?: EventHandler<TElement, NativeEvents["webkitanimationstart"]>
  /**
   * Capture phase. Legacy prefixed animationstart event. Prefer onAnimationStart.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/animationstart_event
   */
  readonly onWebkitAnimationStartCapture?: EventHandler<
    TElement,
    NativeEvents["webkitanimationstart"]
  >
  /**
   * Legacy prefixed transitionend event. Prefer onTransitionEnd.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionend_event
   */
  readonly onWebkitTransitionEnd?: EventHandler<TElement, NativeEvents["webkittransitionend"]>
  /**
   * Capture phase. Legacy prefixed transitionend event. Prefer onTransitionEnd.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/transitionend_event
   */
  readonly onWebkitTransitionEndCapture?: EventHandler<
    TElement,
    NativeEvents["webkittransitionend"]
  >
  /**
   * Runs for wheel or similar scrolling-device input; scrolling is not guaranteed.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/wheel_event
   */
  readonly onWheel?: EventHandler<TElement, NativeEvents["wheel"]>
  /**
   * Capture phase. Runs for wheel or similar scrolling-device input; scrolling is not guaranteed.
   *
   * @see https://developer.mozilla.org/docs/Web/API/Element/wheel_event
   */
  readonly onWheelCapture?: EventHandler<TElement, NativeEvents["wheel"]>
}

export type { DOMAttributes, DOMEvent, EventHandler }
