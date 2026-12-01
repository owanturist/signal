import { screen } from "@testing-library/dom"

import { render } from "../../helpers"

it("replaces existing container children with empty root output", () => {
  const container = document.createElement("main")

  const App = () => null

  container.append(document.createElement("aside"))

  const { unmount } = render(<App />, { container })

  expect(screen.queryByRole("complementary")).toBeNull()
  expect(container.textContent).toBe("")

  unmount()
})
