import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { AuthorizedOntologyField } from "../catalog/AuthorizedOntologyField"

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

vi.mock("../catalog/useOntologyOptions", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useOntologyOptions")
  >("../catalog/useOntologyOptions")
  return {
    ...actual,
    preloadOntologyOptions: () => createResolvedPromise(),
  }
})

test("renders initial value with Edit button and switches to Autocomplete on click", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <AuthorizedOntologyField
        id="DBS0236123"
        field="genetic_modification"
        label="Genetic Modification"
        ontologyFile="dicty_genetic_modification.json"
        value={INITIAL_VALUE}
      />
    </MockedProvider>,
  )

  expect(screen.getByText(INITIAL_VALUE)).toBeInTheDocument()
  await user.click(screen.getByRole("button", { name: /^edit$/i }))

  expect(await screen.findByRole("combobox")).toHaveValue(INITIAL_VALUE)

  await user.click(screen.getByRole("button", { name: /cancel/i }))
  expect(await screen.findByText(INITIAL_VALUE)).toBeInTheDocument()
})

test("renders disabled Edit button when disabled prop is true", () => {
  render(
    <MockedProvider addTypename={false}>
      <AuthorizedOntologyField
        id="DBS0236123"
        field="genetic_modification"
        label="Genetic Modification"
        ontologyFile="dicty_genetic_modification.json"
        value={INITIAL_VALUE}
        disabled
      />
    </MockedProvider>,
  )

  expect(screen.getByText(INITIAL_VALUE)).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^edit$/i })).toBeDisabled()
})
