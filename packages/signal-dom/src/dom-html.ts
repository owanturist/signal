import type { Commit } from "./commit"
import { type Container, HTML_NAMESPACE } from "./dom"
import { optionSelect } from "./dom-select"
import { hostScope } from "./portal-range"

function elementContent(element: Element): Container {
  if (element.namespaceURI === HTML_NAMESPACE && element.localName === "template") {
    // biome-ignore lint/nursery/noUnsafeTypeAssertion: This is a native HTML template element.
    return (element as HTMLTemplateElement).content
  }

  return element
}

function patchUnsafeHTML(element: Element, target: Container, html: string, commit: Commit): void {
  const previous = Array.from<Node>(target.childNodes)
  const firstPortal = hostScope(target).before
  const portaled = firstPortal === null ? [] : previous.slice(previous.indexOf(firstPortal))
  commit.changeOptions(optionSelect(element.parentNode, element))

  element.innerHTML = html
  commit.record(() => {
    target.replaceChildren()
    for (const node of previous) {
      target.appendChild(node)
    }
  })
  for (const node of portaled) {
    target.appendChild(node)
  }
}

export { elementContent, patchUnsafeHTML }
