import type { Commit } from "./commit"

const values = new WeakMap<HTMLSelectElement, string | null>()

function isSelect(node: Node | null): node is HTMLSelectElement {
  return node !== null && "localName" in node && node.localName === "select" && "options" in node
}

function isElement(node: Node | null): node is Element {
  return node?.nodeType === 1
}

/** Finds the select affected by a change to an option, option group, or option's text. */
function optionSelect(parent: Node | null, child: Node): HTMLSelectElement | null {
  if (!isElement(parent)) {
    return null
  }

  if (
    parent.localName === "option" ||
    (isElement(child) && (child.localName === "option" || child.localName === "optgroup"))
  ) {
    const container = parent.localName === "option" ? parent.parentElement : parent
    const select = container?.localName === "optgroup" ? container.parentElement : container
    return isSelect(select) ? select : null
  }

  return null
}

function setSelectControl(
  select: HTMLSelectElement,
  value: string | null | undefined,
  commit?: Commit,
): void {
  const previous = values.get(select)
  if (previous === value) {
    return
  }

  commit?.record(() => setSelectControl(select, previous))
  if (value === undefined) {
    values.delete(select)
  } else {
    values.set(select, value)
  }
}

function restoreSelectValue(select: HTMLSelectElement | null): void {
  if (select === null) {
    return
  }

  const value = values.get(select)
  if (value === null) {
    select.selectedIndex = -1
  } else if (value !== undefined) {
    select.value = value
  }
}

function setSelectValue(select: HTMLSelectElement, value: unknown, commit?: Commit): void {
  if (Array.isArray(value)) {
    throw new TypeError('The "value" prop on <select> must be a scalar. Arrays are unsupported.')
  }
  setSelectControl(select, value == null ? null : String(value), commit)
  restoreSelectValue(select)
}

function rememberSelection(select: HTMLSelectElement, commit: Commit): void {
  const selected = Array.from(select.options).filter((option) => option.selected)
  commit.record(() => {
    select.selectedIndex = -1
    for (const option of selected) {
      option.selected = true
    }
  })
}

export {
  isSelect,
  optionSelect,
  rememberSelection,
  restoreSelectValue,
  setSelectControl,
  setSelectValue,
}
