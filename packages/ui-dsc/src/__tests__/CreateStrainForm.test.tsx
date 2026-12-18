import { vi, test, expect, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import { useSearchStocksLazyQuery } from "dicty-graphql-schema"
import { CreateStrainForm } from "../catalog/CreateStrainForm"
import { StrainCreateErrorType } from "../catalog/useAuthorizedCreateStrain"

const mockNavigate = vi.fn()
const mockCreateStrain = vi.fn()
const mockSearchStocks = vi.fn()

vi.mock("dicty-graphql-schema", async () => {
  const actual = await vi.importActual<typeof import("dicty-graphql-schema")>(
    "dicty-graphql-schema",
  )
  return {
    ...actual,
    useSearchStocksLazyQuery: vi.fn(),
  }
})

vi.mock("react-router-dom", async () => {
  const actual =
    await vi.importActual<typeof import("react-router-dom")>("react-router-dom")
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock("../catalog/useAuthorizedCreateStrain", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useAuthorizedCreateStrain")
  >("../catalog/useAuthorizedCreateStrain")
  return {
    ...actual,
    useAuthorizedCreateStrain: () => mockCreateStrain,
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
              id: "DBS0235559",
              stock_label: "AX4",
            },
          ],
        },
      },
      loading: false,
    } as unknown as ReturnType<typeof useSearchStocksLazyQuery>[1],
  ])
})

test("renders form fields and disables Create button until required fields are valid", async () => {
  const user = userEvent.setup()

  render(
    <MemoryRouter>
      <CreateStrainForm />
    </MemoryRouter>,
  )

  const createButton = screen.getByRole("button", { name: /^create$/i })
  expect(createButton).toBeDisabled()

  const descriptorInput = screen.getByLabelText(/strain descriptor/i)
  const systematicNameInput = screen.getByLabelText(/systematic name/i)

  await user.type(descriptorInput, "regA-")
  await user.type(systematicNameInput, "DBS0350999")

  expect(createButton).toBeEnabled()
})

test("shows validation error when strain descriptor or genotype is invalid", async () => {
  const user = userEvent.setup()

  render(
    <MemoryRouter>
      <CreateStrainForm />
    </MemoryRouter>,
  )

  const descriptorInput = screen.getByLabelText(/strain descriptor/i)
  const genotypeInput = screen.getByLabelText(/genotype/i)

  await user.type(descriptorInput, "regA[[")
  expect(
    screen.getByText(/invalid strain descriptor nomenclature/i),
  ).toBeInTheDocument()

  await user.type(genotypeInput, "axeA2,bsRcas]")
  expect(screen.getByText(/invalid genotype nomenclature/i)).toBeInTheDocument()
})

test("submits form and redirects to /strains/:id on successful creation", async () => {
  const user = userEvent.setup()
  mockCreateStrain.mockReturnValue(
    TEright({
      data: {
        createStrain: {
          id: "DBS0350999",
          created_by: { id: "1" },
        },
      },
    }),
  )

  render(
    <MemoryRouter>
      <CreateStrainForm />
    </MemoryRouter>,
  )

  await user.type(screen.getByLabelText(/strain descriptor/i), "regA-")
  await user.type(screen.getByLabelText(/systematic name/i), "DBS0350999")
  await user.type(
    screen.getByLabelText(/strain summary/i),
    "regA null mutant strain",
  )

  await user.click(screen.getByRole("button", { name: /^create$/i }))

  await waitFor(() => {
    expect(mockCreateStrain).toHaveBeenCalledWith({
      label: "regA-",
      systematic_name: "DBS0350999",
      species: "Dictyostelium discoideum",
      in_stock: true,
      summary: "regA null mutant strain",
      depositor: undefined,
      plasmid: undefined,
      parent: undefined,
      genotypes: undefined,
    })
    expect(mockNavigate).toHaveBeenCalledWith("/strains/DBS0350999")
  })
})

test("displays error alert when creation fails", async () => {
  const user = userEvent.setup()
  mockCreateStrain.mockReturnValue(
    TEleft({
      errorType: StrainCreateErrorType.CREATE,
      message: "Could not create strain",
    }),
  )

  render(
    <MemoryRouter>
      <CreateStrainForm />
    </MemoryRouter>,
  )

  await user.type(screen.getByLabelText(/strain descriptor/i), "regA-")
  await user.type(screen.getByLabelText(/systematic name/i), "DBS0350999")
  await user.click(screen.getByRole("button", { name: /^create$/i }))

  expect(await screen.findByText("Could not create strain")).toBeInTheDocument()
})
