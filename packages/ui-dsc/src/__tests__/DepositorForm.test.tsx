import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import { UserByEmailDocument } from "dicty-graphql-schema"
import { DepositorForm } from "../catalog/DepositorForm"
import { StrainUpdateErrorType } from "../catalog/useAuthorizedUpdateStrain"

const TEST_ID = "DBS0236123"
const DEPOSITOR_EMAIL = "adrian@harwood.org"
const DEPOSITOR_FIRST_NAME = "Adrian"
const DEPOSITOR_LAST_NAME = "Harwood"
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

const userMocks = [
  {
    request: {
      query: UserByEmailDocument,
      variables: {
        email: DEPOSITOR_EMAIL,
      },
    },
    result: {
      data: {
        userByEmail: {
          id: "878898",
          first_name: DEPOSITOR_FIRST_NAME,
          last_name: DEPOSITOR_LAST_NAME,
          email: DEPOSITOR_EMAIL,
        },
      },
    },
  },
]

const errorMocks = [
  {
    request: {
      query: UserByEmailDocument,
      variables: {
        email: "unknown@example.com",
      },
    },
    error: new Error("User not found"),
  },
]

beforeEach(() => {
  mockUpdate.mockClear()
})

test("renders Select Depositor heading, email search input, and disabled Save button", () => {
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={userMocks} addTypename={false}>
      <DepositorForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  expect(
    screen.getByRole("heading", { name: /select depositor/i }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/search user by email/i)).toBeInTheDocument()
  expect(
    screen.getByText(/enter a user email to search for a depositor/i),
  ).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled()
  expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument()
})

test("searches user by email via useUserByEmailLazyQuery and saves depositor email", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={userMocks} addTypename={false}>
      <DepositorForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.type(
    screen.getByLabelText(/search user by email/i),
    DEPOSITOR_EMAIL,
  )

  expect(
    await screen.findByText(
      `${DEPOSITOR_FIRST_NAME} ${DEPOSITOR_LAST_NAME} (${DEPOSITOR_EMAIL})`,
    ),
  ).toBeInTheDocument()

  const saveButton = screen.getByRole("button", { name: /^save$/i })
  expect(saveButton).not.toBeDisabled()
  await user.click(saveButton)

  expect(mockUpdate).toHaveBeenCalledWith(TEST_ID, {
    depositor: DEPOSITOR_EMAIL,
  })
  expect(mockSetOpen).toHaveBeenCalledWith(false)
})

test("shows error status when user email is not found", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={errorMocks} addTypename={false}>
      <DepositorForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.type(
    screen.getByLabelText(/search user by email/i),
    "unknown@example.com",
  )

  expect(
    await screen.findByText(
      /could not find user with email "unknown@example\.com"/i,
    ),
  ).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled()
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
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={userMocks} addTypename={false}>
      <DepositorForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.type(
    screen.getByLabelText(/search user by email/i),
    DEPOSITOR_EMAIL,
  )

  await screen.findByText(
    `${DEPOSITOR_FIRST_NAME} ${DEPOSITOR_LAST_NAME} (${DEPOSITOR_EMAIL})`,
  )

  await user.click(screen.getByRole("button", { name: /^save$/i }))

  expect(await screen.findByText(errorMessage)).toBeInTheDocument()
  expect(mockSetOpen).not.toHaveBeenCalled()
})

test("closes dialog without calling update when Cancel is clicked", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={userMocks} addTypename={false}>
      <DepositorForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  expect(mockUpdate).not.toHaveBeenCalled()
  expect(mockSetOpen).toHaveBeenCalledWith(false)
})
