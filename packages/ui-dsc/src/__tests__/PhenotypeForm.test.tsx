import { vi, test, expect, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { of as TEof, left as TEleft } from "fp-ts/TaskEither"
import { type Phenotype, PublicationDocument } from "dicty-graphql-schema"
import { PhenotypeForm } from "../catalog/PhenotypeForm"
import {
  addPhenotypeFailureError,
  updatePhenotypeFailureError,
} from "../catalog/useAuthorizedPhenotypeMutations"

const STRAIN_ID = "DBS0350966"
const ABOLISHED_SPORULATION = "abolished sporulation"
const DECREASED_SPORULATION = "decreased sporulation"
const NON_NUTRIENT_AGAR = "on non-nutrient agar"
const SUBMERGED_CULTURE = "in submerged culture"
const FRUITING_BODY_DEV = "fruiting body development"
const CONFOCAL_MICROSCOPY = "confocal microscopy"
const PUBLICATION_ID = "11084033"
const EXISTING_NOTE = "spores are round"
const PHENOTYPE_LABEL = "* Phenotype"
const REFERENCE_LABEL = "* Reference"

const mockAddPhenotype = vi.fn()
const mockUpdatePhenotype = vi.fn()

vi.mock("../catalog/useAuthorizedPhenotypeMutations", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useAuthorizedPhenotypeMutations")
  >("../catalog/useAuthorizedPhenotypeMutations")
  return {
    ...actual,
    useAuthorizedAddStrainPhenotype: () => mockAddPhenotype,
    useAuthorizedUpdateStrainPhenotype: () => mockUpdatePhenotype,
  }
})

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
    preloadOntologyOptions: (url: string) => {
      if (url.includes("phenotypes")) {
        return makeFulfilledPromise([
          ABOLISHED_SPORULATION,
          DECREASED_SPORULATION,
        ])
      }
      if (url.includes("environment")) {
        return makeFulfilledPromise([NON_NUTRIENT_AGAR, SUBMERGED_CULTURE])
      }
      return makeFulfilledPromise([FRUITING_BODY_DEV, CONFOCAL_MICROSCOPY])
    },
  }
})

const mockPublicationData = {
  id: PUBLICATION_ID,
  pub_date: "2000-11-17T00:00:00.000Z",
  title: "Myosin I phosphorylation is increased by chemotactic stimulation.",
  abstract: "",
  journal: "The Journal of biological chemistry",
  volume: "276",
  issue: "",
  pages: "5235-5239",
  doi: "10.1074/jbc.m008319200",
  authors: [{ initials: "", last_name: "Gliksman" }],
}

const existingPhenotype: Phenotype = {
  phenotype: ABOLISHED_SPORULATION,
  environment: NON_NUTRIENT_AGAR,
  assay: FRUITING_BODY_DEV,
  note: EXISTING_NOTE,
  publication: mockPublicationData as Phenotype["publication"],
}

const publicationMocks = [
  {
    request: {
      query: PublicationDocument,
      variables: { id: PUBLICATION_ID },
    },
    result: {
      data: { publication: mockPublicationData },
    },
    maxUsageCount: Number.POSITIVE_INFINITY,
  },
  {
    request: {
      query: PublicationDocument,
      variables: { id: "99999999" },
    },
    result: {
      data: { publication: undefined },
    },
    maxUsageCount: Number.POSITIVE_INFINITY,
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  mockAddPhenotype.mockReturnValue(
    TEof({ data: { addStrainPhenotype: { id: STRAIN_ID } } }),
  )
  mockUpdatePhenotype.mockReturnValue(
    TEof({ data: { updateStrainPhenotype: { id: STRAIN_ID } } }),
  )
})

test("renders Add Phenotype mode with empty fields and submits via add mutation", async () => {
  const user = userEvent.setup()
  const setOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <PhenotypeForm strainId={STRAIN_ID} setOpen={setOpen} />
    </MockedProvider>,
  )

  expect(
    screen.getByRole("heading", { name: "Add Phenotype" }),
  ).toBeInTheDocument()
  const addButton = screen.getByRole("button", { name: "Add" })
  expect(addButton).toBeDisabled()

  const phenotypeInput = screen.getByLabelText(PHENOTYPE_LABEL)
  await user.click(phenotypeInput)
  await user.click(
    await screen.findByRole("option", { name: ABOLISHED_SPORULATION }),
  )

  const assayInput = screen.getByLabelText("Assay")
  await user.click(assayInput)
  await user.click(
    await screen.findByRole("option", { name: FRUITING_BODY_DEV }),
  )

  const environmentInput = screen.getByLabelText("Environment")
  await user.click(environmentInput)
  await user.click(
    await screen.findByRole("option", { name: NON_NUTRIENT_AGAR }),
  )

  const noteInput = screen.getByLabelText("Note")
  await user.click(noteInput)
  await user.paste("new note")

  const referenceInput = screen.getByLabelText(REFERENCE_LABEL)
  await user.click(referenceInput)
  await user.paste(PUBLICATION_ID)
  await user.tab()

  await waitFor(() => {
    expect(addButton).toBeEnabled()
  })

  await user.click(addButton)

  await waitFor(() => {
    expect(mockAddPhenotype).toHaveBeenCalledWith(STRAIN_ID, {
      phenotype: ABOLISHED_SPORULATION,
      environment: NON_NUTRIENT_AGAR,
      assay: FRUITING_BODY_DEV,
      publication: PUBLICATION_ID,
      notes: "new note",
    })
  })
  expect(setOpen).toHaveBeenCalledWith(false)
})

test("renders Edit Phenotype mode pre-populated and submits via update mutation", async () => {
  const user = userEvent.setup()
  const setOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <PhenotypeForm
        strainId={STRAIN_ID}
        setOpen={setOpen}
        initialPhenotype={existingPhenotype}
      />
    </MockedProvider>,
  )

  expect(
    screen.getByRole("heading", { name: "Edit Phenotype" }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(PHENOTYPE_LABEL)).toHaveValue(
    ABOLISHED_SPORULATION,
  )
  expect(screen.getByLabelText("Assay")).toHaveValue(FRUITING_BODY_DEV)
  expect(screen.getByLabelText("Environment")).toHaveValue(NON_NUTRIENT_AGAR)
  expect(screen.getByLabelText("Note")).toHaveValue(EXISTING_NOTE)
  expect(screen.getByLabelText(REFERENCE_LABEL)).toHaveValue(PUBLICATION_ID)

  const saveButton = screen.getByRole("button", { name: "Save" })
  await waitFor(() => {
    expect(saveButton).toBeEnabled()
  })

  const phenotypeInput = screen.getByLabelText(PHENOTYPE_LABEL)
  await user.click(phenotypeInput)
  await user.click(
    await screen.findByRole("option", { name: DECREASED_SPORULATION }),
  )

  const noteInput = screen.getByLabelText("Note")
  await user.clear(noteInput)
  await user.paste("updated spore note")

  await user.click(saveButton)

  await waitFor(() => {
    expect(mockUpdatePhenotype).toHaveBeenCalledWith(
      STRAIN_ID,
      {
        phenotype: ABOLISHED_SPORULATION,
        environment: NON_NUTRIENT_AGAR,
        assay: FRUITING_BODY_DEV,
        publication: PUBLICATION_ID,
        notes: EXISTING_NOTE,
      },
      {
        phenotype: DECREASED_SPORULATION,
        environment: NON_NUTRIENT_AGAR,
        assay: FRUITING_BODY_DEV,
        publication: PUBLICATION_ID,
        notes: "updated spore note",
      },
    )
  })
  expect(mockAddPhenotype).not.toHaveBeenCalled()
  expect(setOpen).toHaveBeenCalledWith(false)
})

test("canceling Edit Phenotype closes the dialog without invoking mutations", async () => {
  const user = userEvent.setup()
  const setOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <PhenotypeForm
        strainId={STRAIN_ID}
        setOpen={setOpen}
        initialPhenotype={existingPhenotype}
      />
    </MockedProvider>,
  )

  const noteInput = screen.getByLabelText("Note")
  await user.clear(noteInput)
  await user.paste("discarded change")

  await user.click(screen.getByRole("button", { name: "Cancel" }))

  expect(setOpen).toHaveBeenCalledWith(false)
  expect(mockUpdatePhenotype).not.toHaveBeenCalled()
  expect(mockAddPhenotype).not.toHaveBeenCalled()
})

test("reports update error and keeps form open when update mutation fails", async () => {
  const user = userEvent.setup()
  const setOpen = vi.fn()
  mockUpdatePhenotype.mockReturnValueOnce(TEleft(updatePhenotypeFailureError))

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <PhenotypeForm
        strainId={STRAIN_ID}
        setOpen={setOpen}
        initialPhenotype={existingPhenotype}
      />
    </MockedProvider>,
  )

  const saveButton = screen.getByRole("button", { name: "Save" })
  await waitFor(() => {
    expect(saveButton).toBeEnabled()
  })

  await user.click(saveButton)

  expect(
    await screen.findByText(updatePhenotypeFailureError.message),
  ).toBeInTheDocument()
  expect(setOpen).not.toHaveBeenCalled()
})

test("reports add error and keeps form open when add mutation fails", async () => {
  const user = userEvent.setup()
  const setOpen = vi.fn()
  mockAddPhenotype.mockReturnValueOnce(TEleft(addPhenotypeFailureError))

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <PhenotypeForm strainId={STRAIN_ID} setOpen={setOpen} />
    </MockedProvider>,
  )

  const phenotypeInput = screen.getByLabelText(PHENOTYPE_LABEL)
  await user.click(phenotypeInput)
  await user.click(
    await screen.findByRole("option", { name: ABOLISHED_SPORULATION }),
  )

  const referenceInput = screen.getByLabelText(REFERENCE_LABEL)
  await user.click(referenceInput)
  await user.paste(PUBLICATION_ID)
  await user.tab()

  const addButton = screen.getByRole("button", { name: "Add" })
  await waitFor(() => {
    expect(addButton).toBeEnabled()
  })

  await user.click(addButton)

  expect(
    await screen.findByText(addPhenotypeFailureError.message),
  ).toBeInTheDocument()
  expect(setOpen).not.toHaveBeenCalled()
})

test("disables Save when publication reference is invalid in edit mode", async () => {
  const user = userEvent.setup()
  const setOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <PhenotypeForm
        strainId={STRAIN_ID}
        setOpen={setOpen}
        initialPhenotype={existingPhenotype}
      />
    </MockedProvider>,
  )

  const saveButton = screen.getByRole("button", { name: "Save" })
  await waitFor(() => {
    expect(saveButton).toBeEnabled()
  })

  const referenceInput = screen.getByLabelText(REFERENCE_LABEL)
  await user.clear(referenceInput)
  await user.paste("99999999")
  await user.tab()

  expect(
    await screen.findByText("* Reference Publication not found"),
  ).toBeInTheDocument()
  expect(saveButton).toBeDisabled()
})
