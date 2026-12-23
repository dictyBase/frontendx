import { vi, test, expect } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { Phenotype, PublicationDocument } from "dicty-graphql-schema"
import { EditableStrainPhenotypeList } from "../catalog/EditableStrainPhenotypeList"
import { strainWithPhenotype } from "../mocks/mockStrain"

const ABOLISHED_SPORULATION = "abolished sporulation"

const publicationMocks = [
  {
    request: {
      query: PublicationDocument,
      variables: { id: "11084033" },
    },
    result: {
      data: {
        publication: strainWithPhenotype.phenotypes?.[0]?.publication,
      },
    },
    maxUsageCount: Number.POSITIVE_INFINITY,
  },
]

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

test("displays phenotype list items with Edit action and Add Phenotype button when phenotypes exist", () => {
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
    screen.getByRole("button", { name: /add phenotype/i }),
  ).toBeInTheDocument()
})

test("opens pre-populated Edit Phenotype dialog when clicking Edit on a row and switches cleanly to Add mode", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList
          strainId={strainWithPhenotype.id}
          phenotypes={strainWithPhenotype.phenotypes as Array<Phenotype>}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  await user.click(
    screen.getByRole("button", { name: /edit abolished sporulation/i }),
  )

  expect(
    screen.getByRole("heading", { name: "Edit Phenotype" }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText("* Phenotype")).toHaveValue(
    ABOLISHED_SPORULATION,
  )
  expect(screen.getByLabelText("Assay")).toHaveValue(
    "fruiting body development",
  )
  expect(screen.getByLabelText("Environment")).toHaveValue(
    "on non-nutrient agar",
  )
  expect(screen.getByLabelText("Note")).toHaveValue(
    "spores are round, do not stain with calcofluor and are not detergent resistant",
  )
  expect(screen.getByLabelText("* Reference")).toHaveValue("11084033")

  await user.click(screen.getByRole("button", { name: "Cancel" }))

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  await user.click(screen.getByRole("button", { name: /add phenotype/i }))
  expect(
    screen.getByRole("heading", { name: "Add Phenotype" }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText("* Phenotype")).toHaveValue("")
  expect(screen.getByLabelText("* Reference")).toHaveValue("")
})
