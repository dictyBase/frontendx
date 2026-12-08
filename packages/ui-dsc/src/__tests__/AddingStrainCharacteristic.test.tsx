import { Suspense } from "react"
import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import { AddingStrainCharacteristic } from "../catalog/AddingStrainCharacteristic"
import { StrainUpdateErrorType } from "../catalog/useAuthorizedUpdateStrain"

const TEST_ID = "DBS0236123"
const EXISTING_CHAR = "axenic"
const NEW_CHAR = "null mutant"
const MOCK_OPTIONS = ["axenic", "blasticidin resistant", "null mutant"]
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

test("renders Autocomplete with available options excluding existing characteristics and saves new item", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetIsAdding = vi.fn()

  render(
    <Suspense fallback={<div>Loading...</div>}>
      <AddingStrainCharacteristic
        id={TEST_ID}
        existingCharacteristics={[EXISTING_CHAR]}
        optionsPromise={createResolvedOptionsPromise()}
        setIsAdding={mockSetIsAdding}
      />
    </Suspense>,
  )

  expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled()

  await user.click(screen.getByRole("button", { name: /open/i }))
  expect(screen.queryByRole("option", { name: EXISTING_CHAR })).toBeNull()
  await user.click(screen.getByRole("option", { name: NEW_CHAR }))

  const saveButton = screen.getByRole("button", { name: /^save$/i })
  expect(saveButton).not.toBeDisabled()
  await user.click(saveButton)

  expect(mockUpdate).toHaveBeenCalledWith(TEST_ID, {
    characteristics: [EXISTING_CHAR, NEW_CHAR],
  })
  expect(mockSetIsAdding).toHaveBeenCalledWith(false)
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
  const mockSetIsAdding = vi.fn()

  render(
    <Suspense fallback={<div>Loading...</div>}>
      <AddingStrainCharacteristic
        id={TEST_ID}
        existingCharacteristics={[]}
        optionsPromise={createResolvedOptionsPromise()}
        setIsAdding={mockSetIsAdding}
      />
    </Suspense>,
  )

  await user.click(screen.getByRole("button", { name: /open/i }))
  await user.click(screen.getByRole("option", { name: NEW_CHAR }))
  await user.click(screen.getByRole("button", { name: /^save$/i }))

  expect(await screen.findByText(errorMessage)).toBeInTheDocument()
  expect(mockSetIsAdding).not.toHaveBeenCalled()
})
