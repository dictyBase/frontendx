import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { AuthorizedEmptyStrainCharacteristics } from "../catalog/AuthorizedEmptyStrainCharacteristics"

const createResolvedPromise = () => {
  const options = ["axenic", "null mutant"]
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

test("renders Create button initially and switches to Autocomplete on click", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <AuthorizedEmptyStrainCharacteristics id="DBS0236123" />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /create/i }))

  expect(await screen.findByRole("combobox")).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /cancel/i }))
  expect(
    await screen.findByRole("button", { name: /create/i }),
  ).toBeInTheDocument()
})

test("renders disabled Create button when disabled prop is true", () => {
  render(
    <MockedProvider addTypename={false}>
      <AuthorizedEmptyStrainCharacteristics id="DBS0236123" disabled />
    </MockedProvider>,
  )

  expect(screen.getByRole("button", { name: /create/i })).toBeDisabled()
})
