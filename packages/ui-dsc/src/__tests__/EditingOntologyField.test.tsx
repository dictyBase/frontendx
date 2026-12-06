import { Suspense } from "react"
import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import { EditingOntologyField } from "../catalog/EditingOntologyField"
import { StrainUpdateErrorType } from "../catalog/useAuthorizedUpdateStrain"

const TEST_ID = "DBS0236123"
const INITIAL_VALUE = "endogenous insertion"
const UPDATED_VALUE = "exogenous mutation"
const MOCK_OPTIONS = [
  "endogenous deletion",
  "endogenous insertion",
  "exogenous insertion",
  "exogenous mutation",
]
const mockUpdate = vi.fn()

vi.mock("../catalog/useAuthorizedUpdateStrain", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useAuthorizedUpdateStrain")
  >("../catalog/useAuthorizedUpdateStrain")
  return {
    ...actual,
    useAuthorizedUpdateStrain: () => mockUpdate,
  }
})

const createResolvedOptionsPromise = () => {
  const promise = Promise.resolve(MOCK_OPTIONS) as Promise<Array<string>> & {
    status?: string
    value?: Array<string>
  }
  promise.status = "fulfilled"
  promise.value = MOCK_OPTIONS
  return promise
}

beforeEach(() => {
  mockUpdate.mockClear()
})

test("renders Autocomplete with initial value and disabled Save button", () => {
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetIsEditing = vi.fn()

  render(
    <Suspense fallback={<div>Loading...</div>}>
      <EditingOntologyField
        id={TEST_ID}
        field="genetic_modification"
        label="Genetic Modification"
        initialValue={INITIAL_VALUE}
        optionsPromise={createResolvedOptionsPromise()}
        setIsEditing={mockSetIsEditing}
      />
    </Suspense>,
  )

  expect(screen.getByRole("combobox")).toHaveValue(INITIAL_VALUE)
  expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled()
  expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument()
})

test("selects an option from preloaded options and saves ontology field", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetIsEditing = vi.fn()

  render(
    <Suspense fallback={<div>Loading...</div>}>
      <EditingOntologyField
        id={TEST_ID}
        field="mutagenesis_method"
        label="Mutagenesis Method"
        initialValue={INITIAL_VALUE}
        optionsPromise={createResolvedOptionsPromise()}
        setIsEditing={mockSetIsEditing}
      />
    </Suspense>,
  )

  await user.click(screen.getByRole("button", { name: /open/i }))
  await user.click(screen.getByRole("option", { name: UPDATED_VALUE }))

  const saveButton = screen.getByRole("button", { name: /^save$/i })
  expect(saveButton).not.toBeDisabled()
  await user.click(saveButton)

  expect(mockUpdate).toHaveBeenCalledWith(TEST_ID, {
    mutagenesis_method: UPDATED_VALUE,
  })
  expect(mockSetIsEditing).toHaveBeenCalledWith(false)
})

test("shows error alert when save fails", async () => {
  const user = userEvent.setup()
  const errorMessage = "Could not update strain data"
  mockUpdate.mockReturnValue(
    TEleft({
      errorType: StrainUpdateErrorType.UPDATE,
      message: errorMessage,
    }),
  )
  const mockSetIsEditing = vi.fn()

  render(
    <Suspense fallback={<div>Loading...</div>}>
      <EditingOntologyField
        id={TEST_ID}
        field="genetic_modification"
        label="Genetic Modification"
        initialValue=""
        optionsPromise={createResolvedOptionsPromise()}
        setIsEditing={mockSetIsEditing}
      />
    </Suspense>,
  )

  await user.click(screen.getByRole("button", { name: /open/i }))
  await user.click(screen.getByRole("option", { name: UPDATED_VALUE }))
  await user.click(screen.getByRole("button", { name: /^save$/i }))

  expect(await screen.findByText(errorMessage)).toBeInTheDocument()
  expect(mockSetIsEditing).not.toHaveBeenCalled()
})

test("exits editing mode without calling update when Cancel is clicked", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetIsEditing = vi.fn()

  render(
    <Suspense fallback={<div>Loading...</div>}>
      <EditingOntologyField
        id={TEST_ID}
        field="genetic_modification"
        label="Genetic Modification"
        initialValue={INITIAL_VALUE}
        optionsPromise={createResolvedOptionsPromise()}
        setIsEditing={mockSetIsEditing}
      />
    </Suspense>,
  )

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  expect(mockUpdate).not.toHaveBeenCalled()
  expect(mockSetIsEditing).toHaveBeenCalledWith(false)
})
