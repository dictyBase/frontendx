import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { AuthorizedGeneticModification } from "../catalog/AuthorizedGeneticModification"

const INITIAL_VALUE = "endogenous insertion"

const createResolvedPromise = () => {
  const options = [INITIAL_VALUE, "exogenous mutation"]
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

test("renders initial value with Edit button and switches to Autocomplete on click", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <AuthorizedGeneticModification id="DBS0236123" value={INITIAL_VALUE} />
    </MockedProvider>,
  )

  expect(screen.getByText(INITIAL_VALUE)).toBeInTheDocument()
  await user.click(screen.getByRole("button", { name: /^edit$/i }))

  expect(await screen.findByRole("combobox")).toHaveValue(INITIAL_VALUE)

  await user.click(screen.getByRole("button", { name: /cancel/i }))
  expect(await screen.findByText(INITIAL_VALUE)).toBeInTheDocument()
})
