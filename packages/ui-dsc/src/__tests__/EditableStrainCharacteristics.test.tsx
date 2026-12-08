import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { right as TEright } from "fp-ts/TaskEither"
import { EditableStrainCharacteristics } from "../catalog/EditableStrainCharacteristics"

const mockUpdate = vi.fn()

const createResolvedPromise = () => {
  const options = ["axenic", "blasticidin resistant", "null mutant"]
  const promise = Promise.resolve(options) as Promise<Array<string>> & {
    status?: string
    value?: Array<string>
  }
  promise.status = "fulfilled"
  promise.value = options
  return promise
}

vi.mock("../catalog/useAuthorizedUpdateStrain", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useAuthorizedUpdateStrain")
  >("../catalog/useAuthorizedUpdateStrain")
  return {
    ...actual,
    useAuthorizedUpdateStrain: () => mockUpdate,
  }
})

vi.mock("../catalog/useOntologyOptions", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useOntologyOptions")
  >("../catalog/useOntologyOptions")
  return {
    ...actual,
    preloadOntologyOptions: () => createResolvedPromise(),
  }
})

beforeEach(() => {
  mockUpdate.mockClear()
})

test("renders existing characteristics as DeletableChips and opens Autocomplete on Create button click", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))

  render(
    <MockedProvider addTypename={false}>
      <EditableStrainCharacteristics
        id="DBS0236123"
        characteristics={["axenic"]}
      />
    </MockedProvider>,
  )

  expect(screen.getByText("axenic")).toBeInTheDocument()
  await user.click(screen.getByRole("button", { name: /create/i }))

  expect(await screen.findByRole("combobox")).toBeInTheDocument()
})
