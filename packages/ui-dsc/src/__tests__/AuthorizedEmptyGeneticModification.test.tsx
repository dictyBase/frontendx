import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { AuthorizedEmptyGeneticModification } from "../catalog/AuthorizedEmptyGeneticModification"

const createResolvedPromise = () => {
  const options = ["endogenous insertion", "exogenous mutation"]
  const promise = Promise.resolve(options) as Promise<Array<string>> & {
    status?: string
    value?: Array<string>
  }
  promise.status = "fulfilled"
  promise.value = options
  return promise
}

vi.mock("../catalog/useGeneticModificationOptions", () => ({
  preloadGeneticModificationOptions: () => createResolvedPromise(),
}))

test("renders Create button initially and switches to Autocomplete on click", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <AuthorizedEmptyGeneticModification id="DBS0236123" />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /create/i }))

  expect(await screen.findByRole("combobox")).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /cancel/i }))
  expect(
    await screen.findByRole("button", { name: /create/i }),
  ).toBeInTheDocument()
})
