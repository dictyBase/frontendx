import { vi, test, expect, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import { Phenotype, PublicationDocument } from "dicty-graphql-schema"
import { EditableStrainPhenotypeList } from "../catalog/EditableStrainPhenotypeList"
import {
  StrainPhenotypeDeleteErrorType,
  phenotypeDeleteFailureError,
} from "../catalog/useAuthorizedDeleteStrainPhenotype"
import { strainWithPhenotype } from "../mocks/mockStrain"

const ABOLISHED_SPORULATION = "abolished sporulation"
const DELETE_ABOLISHED_LABEL = /delete abolished sporulation/i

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

test("displays phenotype list items with Edit and Delete actions and Add Phenotype button when phenotypes exist", () => {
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

test("opens confirmation dialog when Delete button is clicked and closes without deleting on Cancel", async () => {
  const user = userEvent.setup()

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

  await user.click(screen.getByRole("button", { name: DELETE_ABOLISHED_LABEL }))

  expect(
    screen.getByRole("heading", { name: /delete phenotype/i }),
  ).toBeInTheDocument()
  expect(
    screen.getByText(/are you sure you want to delete this phenotype\?/i),
  ).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /^cancel$/i }))

  await waitFor(() => {
    expect(
      screen.queryByRole("heading", { name: /delete phenotype/i }),
    ).not.toBeInTheDocument()
  })
  expect(mockDeletePhenotype).not.toHaveBeenCalled()
})

test("deletes phenotype and closes confirmation dialog when confirmed", async () => {
  const user = userEvent.setup()
  const phenotypes = strainWithPhenotype.phenotypes as Array<Phenotype>
  const targetPhenotype = phenotypes.find(
    (item) => item.phenotype === ABOLISHED_SPORULATION,
  )

  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList
          strainId={strainWithPhenotype.id}
          phenotypes={phenotypes}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: DELETE_ABOLISHED_LABEL }))

  await user.click(screen.getByRole("button", { name: /^delete$/i }))

  expect(mockDeletePhenotype).toHaveBeenCalledWith(
    strainWithPhenotype.id,
    targetPhenotype,
  )
  await waitFor(() => {
    expect(
      screen.queryByRole("heading", { name: /delete phenotype/i }),
    ).not.toBeInTheDocument()
  })
})

test("displays error alert when phenotype deletion fails", async () => {
  const user = userEvent.setup()
  mockDeletePhenotype.mockReturnValue(
    TEleft({
      errorType: StrainPhenotypeDeleteErrorType.DELETE,
      message: phenotypeDeleteFailureError.message,
    }),
  )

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

  await user.click(screen.getByRole("button", { name: DELETE_ABOLISHED_LABEL }))
  await user.click(screen.getByRole("button", { name: /^delete$/i }))

  expect(
    await screen.findByText(phenotypeDeleteFailureError.message),
  ).toBeInTheDocument()
})

test("disables row Edit and Delete buttons while keeping Add Phenotype enabled when disableRowActions is true", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList
          strainId={strainWithPhenotype.id}
          phenotypes={strainWithPhenotype.phenotypes as Array<Phenotype>}
          disableRowActions
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(
    screen.getByRole("button", { name: /edit abolished sporulation/i }),
  ).toBeDisabled()
  expect(
    screen.getByRole("button", { name: DELETE_ABOLISHED_LABEL }),
  ).toBeDisabled()
  expect(screen.getByRole("button", { name: /add phenotype/i })).toBeEnabled()
})
