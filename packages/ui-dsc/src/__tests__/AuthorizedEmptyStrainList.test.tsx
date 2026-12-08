import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { right as TEright } from "fp-ts/TaskEither"
import { AuthorizedEmptyStrainList } from "../catalog/AuthorizedEmptyStrainList"

const mockUpdate = vi.fn()

beforeEach(() => {
  mockUpdate.mockClear()
})

vi.mock("../catalog/useAuthorizedUpdateStrain", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useAuthorizedUpdateStrain")
  >("../catalog/useAuthorizedUpdateStrain")
  return {
    ...actual,
    useAuthorizedUpdateStrain: () => mockUpdate,
  }
})

vi.mock("../catalog/MorphingButton", () => ({
  MorphingButton: ({ onAdd }: { onAdd: (value: string) => () => unknown }) => (
    <div>
      <button
        type="button"
        onClick={() => {
          onAdd("test-value")()
        }}>
        +
      </button>
      <button
        type="button"
        onClick={() => {
          onAdd("")()
        }}>
        Add Empty
      </button>
    </div>
  ),
}))

test("should render MorphingButton and call update on add", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))

  render(<AuthorizedEmptyStrainList id="DBS0236123" field="genes" />)

  const addButton = screen.getByRole("button", { name: "+" })
  expect(addButton).toBeInTheDocument()

  await user.click(addButton)
  expect(mockUpdate).toHaveBeenCalledWith("DBS0236123", {
    genes: ["test-value"],
  })
})

test("should not call update when value is empty", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))

  render(<AuthorizedEmptyStrainList id="DBS0236123" field="genes" />)

  await user.click(screen.getByRole("button", { name: /add empty/i }))
  expect(mockUpdate).not.toHaveBeenCalled()
})
