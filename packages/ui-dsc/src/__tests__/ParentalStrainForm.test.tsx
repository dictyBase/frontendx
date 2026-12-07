import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import {
  SearchStocksDocument,
  StockEntityType,
  StockSearchFieldEnum,
} from "dicty-graphql-schema"
import { ParentalStrainForm } from "../catalog/ParentalStrainForm"
import { StrainUpdateErrorType } from "../catalog/useAuthorizedUpdateStrain"

const TEST_ID = "DBS0236123"
const PARENT_ID = "DBS0350762"
const PARENT_LABEL = "AX2"
const SEARCH_QUERY = "AX2"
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

const searchMocks = [
  {
    request: {
      query: SearchStocksDocument,
      variables: {
        query: SEARCH_QUERY,
        entity: StockEntityType.Strain,
      },
    },
    result: {
      data: {
        searchStocks: {
          limit: 50,
          totalCount: 1,
          results: [
            {
              id: PARENT_ID,
              entity: StockEntityType.Strain,
              field: StockSearchFieldEnum.Label,
              display_text: PARENT_LABEL,
              score: 1,
              summary: "AX2 axenic wild type strain",
              stock_label: PARENT_LABEL,
              in_stock: true,
              stock_type: "regular",
            },
          ],
        },
      },
    },
  },
]

beforeEach(() => {
  mockUpdate.mockClear()
})

test("renders Select Parental Strain heading, search input, and disabled Save button", () => {
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={searchMocks} addTypename={false}>
      <ParentalStrainForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  expect(
    screen.getByRole("heading", { name: /select parental strain/i }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/search strains/i)).toBeInTheDocument()
  expect(screen.getByText(/search for a strain/i)).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled()
  expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument()
})

test("searches strains via searchStocks, displays Strain Descriptor and ID, selects a strain, and saves", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={searchMocks} addTypename={false}>
      <ParentalStrainForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.type(screen.getByLabelText(/search strains/i), SEARCH_QUERY)

  const descriptorElement = await screen.findByText(PARENT_LABEL)
  expect(descriptorElement).toBeInTheDocument()
  expect(screen.getByText(PARENT_ID)).toBeInTheDocument()
  expect(
    screen.queryByText("AX2 axenic wild type strain"),
  ).not.toBeInTheDocument()

  await user.click(descriptorElement)

  expect(
    screen.getByText(`Selected: ${PARENT_LABEL} (${PARENT_ID})`),
  ).toBeInTheDocument()

  const saveButton = screen.getByRole("button", { name: /^save$/i })
  expect(saveButton).not.toBeDisabled()
  await user.click(saveButton)

  expect(mockUpdate).toHaveBeenCalledWith(TEST_ID, {
    parent: PARENT_ID,
  })
  expect(mockSetOpen).toHaveBeenCalledWith(false)
})

test("disables Save button when selected strain matches currentParent", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={searchMocks} addTypename={false}>
      <ParentalStrainForm
        id={TEST_ID}
        currentParent={{ id: PARENT_ID, label: PARENT_LABEL }}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  await user.type(screen.getByLabelText(/search strains/i), SEARCH_QUERY)

  const option = await screen.findByText(PARENT_LABEL)
  await user.click(option)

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
    <MockedProvider mocks={searchMocks} addTypename={false}>
      <ParentalStrainForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.type(screen.getByLabelText(/search strains/i), SEARCH_QUERY)

  const option = await screen.findByText(PARENT_LABEL)
  await user.click(option)

  await user.click(screen.getByRole("button", { name: /^save$/i }))

  expect(await screen.findByText(errorMessage)).toBeInTheDocument()
  expect(mockSetOpen).not.toHaveBeenCalled()
})

test("closes dialog without calling update when Cancel is clicked", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={searchMocks} addTypename={false}>
      <ParentalStrainForm id={TEST_ID} setOpen={mockSetOpen} />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  expect(mockUpdate).not.toHaveBeenCalled()
  expect(mockSetOpen).toHaveBeenCalledWith(false)
})
