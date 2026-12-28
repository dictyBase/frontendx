import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { right as TEright } from "fp-ts/TaskEither"
import { Phenotype } from "dicty-graphql-schema"
import { EditableStrainPhenotypeList } from "../catalog/EditableStrainPhenotypeList"
import { strainWithPhenotype } from "../mocks/mockStrain"

const ABOLISHED_SPORULATION = "abolished sporulation"
const DELETE_ABOLISHED_LABEL = /delete abolished sporulation/i

const makeFulfilledPromise = (options: Array<string>) => {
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
    preloadOntologyOptions: () =>
      makeFulfilledPromise([
        ABOLISHED_SPORULATION,
        "on non-nutrient agar",
        "fruiting body development",
      ]),
  }
})

const mockDeletePhenotype = vi.fn()

vi.mock("../catalog/useAuthorizedDeleteStrainPhenotype", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useAuthorizedDeleteStrainPhenotype")
  >("../catalog/useAuthorizedDeleteStrainPhenotype")
  return {
    ...actual,
    useAuthorizedDeleteStrainPhenotype: () => mockDeletePhenotype,
  }
})

beforeEach(() => {
  mockDeletePhenotype.mockReset()
  mockDeletePhenotype.mockReturnValue(
    TEright({ data: { deleteStrainPhenotype: { success: true } } }),
  )
})

test("displays prominent empty state and Add Phenotype button when phenotypes array is empty", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList strainId="DBS0236123" phenotypes={[]} />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(
    screen.getByText(/no phenotypes have been added to this strain yet\./i),
  ).toBeInTheDocument()
  const addButton = screen.getByRole("button", { name: /add phenotype/i })
  expect(addButton).toBeInTheDocument()

  await user.click(addButton)
  expect(
    screen.getByRole("heading", { name: /add phenotype/i }),
  ).toBeInTheDocument()
})

test("displays phenotype list items with Edit and disabled Delete actions and enabled Add Phenotype button when phenotypes exist", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList
          strainId={strainWithPhenotype.id}
          phenotypes={strainWithPhenotype.phenotypes as Array<Phenotype>}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(screen.getByText(ABOLISHED_SPORULATION)).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: /edit abolished sporulation/i }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: DELETE_ABOLISHED_LABEL }),
  ).toBeDisabled()
  expect(screen.getByRole("button", { name: /add phenotype/i })).toBeEnabled()
})
