import { useState } from "react"
import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { StockEntityType, useSearchStocksLazyQuery } from "dicty-graphql-schema"
import { ParentalStrainAutocomplete } from "../catalog/ParentalStrainAutocomplete"

const mockSearchStocks = vi.fn()
const PARENT_STRAIN_ID = "DBS0235559"
const PARENT_STRAIN_LABEL = "AX4"
const OPTION_LABEL = `(${PARENT_STRAIN_ID}) ${PARENT_STRAIN_LABEL}`

vi.mock("dicty-graphql-schema", async () => {
  const actual = await vi.importActual<typeof import("dicty-graphql-schema")>(
    "dicty-graphql-schema",
  )
  return {
    ...actual,
    useSearchStocksLazyQuery: vi.fn(),
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useSearchStocksLazyQuery).mockReturnValue([
    mockSearchStocks,
    {
      data: {
        searchStocks: {
          results: [
            {
              id: PARENT_STRAIN_ID,
              stock_label: PARENT_STRAIN_LABEL,
            },
          ],
        },
      },
      loading: false,
    } as unknown as ReturnType<typeof useSearchStocksLazyQuery>[1],
  ])
})

const ControlledParentalStrainAutocomplete = ({
  onSelect,
}: {
  onSelect: (strainId: string) => void
}) => {
  const [value, setValue] = useState("")
  return (
    <ParentalStrainAutocomplete
      value={value}
      onChange={(nextId) => {
        setValue(nextId)
        onSelect(nextId)
      }}
    />
  )
}

test("triggers searchStocks query on input and renders option label as (strain id) + strain label", async () => {
  const user = userEvent.setup()
  const mockOnSelect = vi.fn()

  render(<ControlledParentalStrainAutocomplete onSelect={mockOnSelect} />)

  const input = screen.getByLabelText("Parental Strain")
  await user.type(input, PARENT_STRAIN_LABEL)

  expect(mockSearchStocks).toHaveBeenCalledWith({
    variables: {
      query: PARENT_STRAIN_LABEL,
      entity: StockEntityType.Strain,
    },
  })

  expect(
    await screen.findByRole("option", { name: OPTION_LABEL }),
  ).toBeInTheDocument()
})

test("displays the formatted option label while passing the strain ID as the selected value", async () => {
  const user = userEvent.setup()
  const mockOnSelect = vi.fn()

  render(<ControlledParentalStrainAutocomplete onSelect={mockOnSelect} />)

  const input = screen.getByLabelText("Parental Strain")
  await user.click(input)

  const option = await screen.findByRole("option", { name: OPTION_LABEL })
  await user.click(option)

  expect(input).toHaveValue(OPTION_LABEL)
  expect(mockOnSelect).toHaveBeenLastCalledWith(PARENT_STRAIN_ID)

  const clearButton = screen.getByTitle("Clear")
  await user.click(clearButton)

  expect(input).toHaveValue("")
  expect(mockOnSelect).toHaveBeenLastCalledWith("")
})
