import { ScopeTracker, walk } from "oxc-walker"
import type { ESTree } from "vite"

/**
 * Aligns the walker's scopes with evaluation of default parameters and switch
 * discriminants. Body variables must not shadow parameters' outer bindings,
 * and case declarations must not shadow the expression selecting a case.
 */
class HookScopes extends ScopeTracker {
  private readonly functionBodies = new WeakSet<ESTree.FunctionBody>()
  private readonly switches: Array<{ node: ESTree.SwitchStatement; entered: boolean }> = []

  public constructor() {
    super({ preserveExitedScopes: true })

    const enter = this.processNodeEnter
    const leave = this.processNodeLeave

    this.processNodeEnter = (node) => {
      if (node.type === "SwitchStatement") {
        this.switches.push({ node, entered: false })

        return
      }

      const current = this.switches.at(-1)

      if (node.type === "SwitchCase" && current && !current.entered) {
        enter(current.node)
        current.entered = true
      }

      if (
        (node.type === "FunctionDeclaration" ||
          node.type === "FunctionExpression" ||
          node.type === "ArrowFunctionExpression") &&
        node.body?.type === "BlockStatement"
      ) {
        this.functionBodies.add(node.body)
      }

      enter(node)
    }
    this.processNodeLeave = (node) => {
      leave(node)

      if (node.type === "SwitchStatement") {
        this.switches.pop()
      }
    }
  }

  protected override getVarScopeKey(): string {
    for (let index = this.scopeOwnerStack.length - 1; index >= 0; index -= 1) {
      const owner = this.scopeOwnerStack[index]

      if (
        owner?.type === "StaticBlock" ||
        owner?.type === "TSModuleBlock" ||
        (owner?.type === "BlockStatement" && this.functionBodies.has(owner))
      ) {
        return this.getScopeKeyAt(index)
      }
    }

    return super.getVarScopeKey()
  }
}

function imported(scopes: ScopeTracker, name: string) {
  const binding = scopes.getDeclaration(name)

  if (binding?.type !== "Import" || binding.importNode.importKind === "type") {
    return null
  }

  const specifier = binding.node

  if (specifier.type === "ImportSpecifier" && specifier.importKind === "type") {
    return null
  }

  const importedName = specifier.type === "ImportSpecifier" ? specifier.imported : specifier.local

  return {
    module: binding.importNode.source.value,
    name: importedName.type === "Identifier" ? importedName.name : importedName.value,
    named: specifier.type === "ImportSpecifier",
    namespace: specifier.type === "ImportNamespaceSpecifier",
  }
}

/** Collects declarations before resolving calls, including hoisted and later declarations. */
function collectBindings(program: ESTree.Program) {
  const scopes = new HookScopes()
  const names = new Set<string>()

  walk(program, {
    scopeTracker: scopes,
    enter(node) {
      if (node.type === "Identifier" || node.type === "JSXIdentifier") {
        names.add(node.name)
      }
    },
  })
  scopes.freeze()

  return { scopes, names }
}

export { collectBindings, imported }
