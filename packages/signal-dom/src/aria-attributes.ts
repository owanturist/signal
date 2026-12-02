import type { ReadableSignal } from "@owanturist/signal"

import type { Booleanish } from "./booleanish"

/** Accessibility roles. Prefer native HTML semantics when they express the intended behavior.
 * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles
 */
type AriaRole =
  | "alert"
  | "alertdialog"
  | "application"
  | "article"
  | "banner"
  | "blockquote"
  | "button"
  | "caption"
  | "cell"
  | "checkbox"
  | "code"
  | "columnheader"
  | "combobox"
  | "complementary"
  | "contentinfo"
  | "definition"
  | "deletion"
  | "dialog"
  | "directory"
  | "document"
  | "emphasis"
  | "feed"
  | "figure"
  | "form"
  | "generic"
  | "grid"
  | "gridcell"
  | "group"
  | "heading"
  | "img"
  | "insertion"
  | "link"
  | "list"
  | "listbox"
  | "listitem"
  | "log"
  | "main"
  | "marquee"
  | "math"
  | "menu"
  | "menubar"
  | "menuitem"
  | "menuitemcheckbox"
  | "menuitemradio"
  | "meter"
  | "navigation"
  | "none"
  | "note"
  | "option"
  | "paragraph"
  | "presentation"
  | "progressbar"
  | "radio"
  | "radiogroup"
  | "region"
  | "row"
  | "rowgroup"
  | "rowheader"
  | "scrollbar"
  | "search"
  | "searchbox"
  | "separator"
  | "slider"
  | "spinbutton"
  | "status"
  | "strong"
  | "subscript"
  | "suggestion"
  | "superscript"
  | "switch"
  | "tab"
  | "table"
  | "tablist"
  | "tabpanel"
  | "term"
  | "textbox"
  | "time"
  | "timer"
  | "toolbar"
  | "tooltip"
  | "tree"
  | "treegrid"
  | "treeitem"

/** Keep property declarations intact so JSX hovers retain their documentation. */
type AriaValue<TValue, TBindable extends boolean> = TBindable extends true
  ? TValue | ReadableSignal<TValue | undefined>
  : TValue

interface AriaAttributes<TBindable extends boolean = false> {
  /**
   * Identifies the active item while focus remains on its container.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-activedescendant
   */
  readonly "aria-activedescendant"?: AriaValue<string, TBindable>
  /**
   * Whether assistive technology announces the entire live region when it changes.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-atomic
   */
  readonly "aria-atomic"?: AriaValue<Booleanish, TBindable>
  /**
   * Describes whether entering text offers completion suggestions.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-autocomplete
   */
  readonly "aria-autocomplete"?: AriaValue<"both" | "inline" | "list" | "none", TBindable>
  /**
   * Supplies a label intended for braille output.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-braillelabel
   */
  readonly "aria-braillelabel"?: AriaValue<string, TBindable>
  /**
   * Supplies a role description intended for braille output.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-brailleroledescription
   */
  readonly "aria-brailleroledescription"?: AriaValue<string, TBindable>
  /**
   * Indicates that updates are in progress; announcements can wait until they finish.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy
   */
  readonly "aria-busy"?: AriaValue<Booleanish, TBindable>
  /**
   * Indicates whether a checkable control is checked, unchecked, or mixed.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-checked
   */
  readonly "aria-checked"?: AriaValue<Booleanish | "mixed", TBindable>
  /**
   * Total number of columns, including columns absent from the DOM. Use -1 when unknown.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-colcount
   */
  readonly "aria-colcount"?: AriaValue<number, TBindable>
  /**
   * One-based column position within a table, grid, or treegrid.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-colindex
   */
  readonly "aria-colindex"?: AriaValue<number, TBindable>
  /**
   * Human-readable alternative to the numeric column position.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-colindextext
   */
  readonly "aria-colindextext"?: AriaValue<string, TBindable>
  /**
   * Number of columns spanned by a cell.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-colspan
   */
  readonly "aria-colspan"?: AriaValue<number, TBindable>
  /**
   * Space-separated IDs of elements controlled by this element.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-controls
   */
  readonly "aria-controls"?: AriaValue<string, TBindable>
  /**
   * Identifies the current item in a related set, such as a page or step.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current
   */
  readonly "aria-current"?: AriaValue<
    Booleanish | "date" | "location" | "page" | "step" | "time",
    TBindable
  >
  /**
   * Space-separated IDs of elements providing an accessible description.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-describedby
   */
  readonly "aria-describedby"?: AriaValue<string, TBindable>
  /**
   * Provides an accessible description as text.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-description
   */
  readonly "aria-description"?: AriaValue<string, TBindable>
  /**
   * IDs of elements containing additional, navigable information.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-details
   */
  readonly "aria-details"?: AriaValue<string, TBindable>
  /**
   * Indicates that the element is unavailable. Does not disable native interaction itself.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled
   */
  readonly "aria-disabled"?: AriaValue<Booleanish, TBindable>
  /**
   * Describes operations supported when a dragged item is dropped here.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-dropeffect
   * @deprecated Deprecated in WAI-ARIA 1.1.
   */
  readonly "aria-dropeffect"?: AriaValue<
    "copy" | "execute" | "link" | "move" | "none" | "popup",
    TBindable
  >
  /**
   * IDs of elements describing an error when aria-invalid indicates a failure.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-errormessage
   */
  readonly "aria-errormessage"?: AriaValue<string, TBindable>
  /**
   * Indicates whether the controlled content is expanded or collapsed.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-expanded
   */
  readonly "aria-expanded"?: AriaValue<Booleanish, TBindable>
  /**
   * IDs suggesting an alternative reading order.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-flowto
   */
  readonly "aria-flowto"?: AriaValue<string, TBindable>
  /**
   * Indicates whether an item is being dragged.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-grabbed
   * @deprecated Deprecated in WAI-ARIA 1.1.
   */
  readonly "aria-grabbed"?: AriaValue<Booleanish, TBindable>
  /**
   * Indicates the availability and kind of interactive popup.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-haspopup
   */
  readonly "aria-haspopup"?: AriaValue<
    Booleanish | "dialog" | "grid" | "listbox" | "menu" | "tree",
    TBindable
  >
  /**
   * Removes this element and its descendants from the accessibility tree when true.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-hidden
   */
  readonly "aria-hidden"?: AriaValue<Booleanish, TBindable>
  /**
   * Indicates a validation error, including grammar or spelling errors.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-invalid
   */
  readonly "aria-invalid"?: AriaValue<Booleanish | "grammar" | "spelling", TBindable>
  /**
   * Lists keyboard shortcuts implemented by the application.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-keyshortcuts
   */
  readonly "aria-keyshortcuts"?: AriaValue<string, TBindable>
  /**
   * Provides an accessible name when visible text cannot name the element.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-label
   */
  readonly "aria-label"?: AriaValue<string, TBindable>
  /**
   * Space-separated IDs of elements providing the accessible name.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-labelledby
   */
  readonly "aria-labelledby"?: AriaValue<string, TBindable>
  /**
   * One-based nesting level within a hierarchical structure.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-level
   */
  readonly "aria-level"?: AriaValue<number, TBindable>
  /**
   * Sets the priority for announcing updates to this live region.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-live
   */
  readonly "aria-live"?: AriaValue<"assertive" | "off" | "polite", TBindable>
  /**
   * Indicates that interaction is restricted to this dialog while it is open.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-modal
   */
  readonly "aria-modal"?: AriaValue<Booleanish, TBindable>
  /**
   * Indicates whether a text input accepts multiple lines.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-multiline
   */
  readonly "aria-multiline"?: AriaValue<Booleanish, TBindable>
  /**
   * Indicates whether more than one item can be selected.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-multiselectable
   */
  readonly "aria-multiselectable"?: AriaValue<Booleanish, TBindable>
  /**
   * Indicates whether the element is arranged horizontally or vertically.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-orientation
   */
  readonly "aria-orientation"?: AriaValue<"horizontal" | "vertical", TBindable>
  /**
   * Space-separated IDs establishing accessibility parentage beyond DOM descendants.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-owns
   */
  readonly "aria-owns"?: AriaValue<string, TBindable>
  /**
   * Provides an input hint when the control has no value.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-placeholder
   */
  readonly "aria-placeholder"?: AriaValue<string, TBindable>
  /**
   * One-based position within a set of related items.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-posinset
   */
  readonly "aria-posinset"?: AriaValue<number, TBindable>
  /**
   * Indicates whether a toggle button is pressed, unpressed, or mixed.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-pressed
   */
  readonly "aria-pressed"?: AriaValue<Booleanish | "mixed", TBindable>
  /**
   * Indicates that a value can be read but not changed.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-readonly
   */
  readonly "aria-readonly"?: AriaValue<Booleanish, TBindable>
  /**
   * Specifies which live-region changes should be announced.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-relevant
   */
  readonly "aria-relevant"?: AriaValue<
    | "additions"
    | "additions removals"
    | "additions text"
    | "all"
    | "removals"
    | "removals additions"
    | "removals text"
    | "text"
    | "text additions"
    | "text removals",
    TBindable
  >
  /**
   * Indicates that a value is required before submission.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-required
   */
  readonly "aria-required"?: AriaValue<Booleanish, TBindable>
  /**
   * Provides a human-readable description of the element’s role.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-roledescription
   */
  readonly "aria-roledescription"?: AriaValue<string, TBindable>
  /**
   * Total number of rows, including rows absent from the DOM. Use -1 when unknown.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-rowcount
   */
  readonly "aria-rowcount"?: AriaValue<number, TBindable>
  /**
   * One-based row position within a table, grid, or treegrid.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-rowindex
   */
  readonly "aria-rowindex"?: AriaValue<number, TBindable>
  /**
   * Human-readable alternative to the numeric row position.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-rowindextext
   */
  readonly "aria-rowindextext"?: AriaValue<string, TBindable>
  /**
   * Number of rows spanned by a cell.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-rowspan
   */
  readonly "aria-rowspan"?: AriaValue<number, TBindable>
  /**
   * Indicates whether the item is selected.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-selected
   */
  readonly "aria-selected"?: AriaValue<Booleanish, TBindable>
  /**
   * Total number of items in the set. Use -1 when unknown.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-setsize
   */
  readonly "aria-setsize"?: AriaValue<number, TBindable>
  /**
   * Describes the sorting direction of a column or row.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-sort
   */
  readonly "aria-sort"?: AriaValue<"ascending" | "descending" | "none" | "other", TBindable>
  /**
   * Largest permitted value of a range control.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuemax
   */
  readonly "aria-valuemax"?: AriaValue<number, TBindable>
  /**
   * Smallest permitted value of a range control.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuemin
   */
  readonly "aria-valuemin"?: AriaValue<number, TBindable>
  /**
   * Current numeric value of a range control.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuenow
   */
  readonly "aria-valuenow"?: AriaValue<number, TBindable>
  /**
   * Human-readable alternative to the numeric range value.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext
   */
  readonly "aria-valuetext"?: AriaValue<string, TBindable>
}

export type { AriaAttributes, AriaRole }
