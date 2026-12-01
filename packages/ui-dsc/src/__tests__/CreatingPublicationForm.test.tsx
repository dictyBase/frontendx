import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { right as TEright, left as TEleft } from "fp-ts/TaskEither"
import { PublicationDocument } from "dicty-graphql-schema"
import {
  CreatingPublicationForm,
  PublicationItem,
} from "../catalog/CreatingPublicationForm"
import { StrainUpdateErrorType } from "../catalog/useAuthorizedUpdateStrain"

const TEST_ID = "DBS0236123"
const PUB_ID = "11084033"
const EXISTING_PUB_ID = "28049717"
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

const mockExistingPublications: Array<PublicationItem> = [
  {
    id: EXISTING_PUB_ID,
    pub_date: "2017-01-03T00:00:00.000Z",
    title:
      "A new HECT ubiquitin ligase regulating chemotaxis and development in Dictyostelium discoideum.",
    journal: "Journal of cell science",
    volume: "130",
    pages: "551-562",
    doi: "10.1242/jcs.194225",
    authors: [{ last_name: "Pergolizzi" }],
  },
]

const publicationMocks = [
  {
    request: {
      query: PublicationDocument,
      variables: { id: PUB_ID },
    },
    result: {
      data: {
        publication: {
          id: PUB_ID,
          doi: "10.1074/jbc.m008319200",
          title:
            "Myosin I phosphorylation is increased by chemotactic stimulation.",
          abstract: "",
          journal: "The Journal of biological chemistry",
          pub_date: "2000-11-17T00:00:00.000Z",
          pages: "5235-5239",
          issue: "",
          volume: "276",
          authors: [{ initials: "M", last_name: "Gliksman" }],
        },
      },
    },
  },
]

beforeEach(() => {
  mockUpdate.mockClear()
})

test("renders Edit References heading, PublicationReferencePanel, and disabled Add button", () => {
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={[]}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  expect(
    screen.getByRole("heading", { name: /edit references/i }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/reference/i)).toBeInTheDocument()
  expect(screen.getByText("Enter a Publication ID")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^add$/i })).toBeDisabled()
  expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument()
})

test("searches publication and adds new reference ID", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={mockExistingPublications}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  const input = screen.getByLabelText(/reference/i)
  await user.type(input, PUB_ID)

  expect(
    await screen.findByText(/myosin i phosphorylation is increased/i),
  ).toBeInTheDocument()

  const addButton = screen.getByRole("button", { name: /^add$/i })
  expect(addButton).not.toBeDisabled()
  await user.click(addButton)

  expect(mockUpdate).toHaveBeenCalledWith(TEST_ID, {
    publications: [EXISTING_PUB_ID, PUB_ID],
  })
})

test("switches dialog content to delete confirmation when Delete button is pressed and deletes on confirmation", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={mockExistingPublications}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /^delete$/i }))

  expect(
    screen.getByRole("heading", { name: /delete reference/i }),
  ).toBeInTheDocument()
  expect(
    screen.getByText(/are you sure you want to delete this reference\?/i),
  ).toBeInTheDocument()
  expect(screen.queryByLabelText(/reference/i)).not.toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /^delete$/i }))

  expect(mockUpdate).toHaveBeenCalledWith(TEST_ID, {
    publications: [],
  })
})

test("returns to reference editor view without deleting when Cancel is pressed on delete confirmation", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={mockExistingPublications}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /^delete$/i }))

  expect(
    screen.getByRole("heading", { name: /delete reference/i }),
  ).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  expect(
    screen.getByRole("heading", { name: /edit references/i }),
  ).toBeInTheDocument()
  expect(mockUpdate).not.toHaveBeenCalled()
})

test("shows error alert when adding a duplicate publication ID", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={mockExistingPublications}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  await user.type(screen.getByLabelText(/reference/i), EXISTING_PUB_ID)
  await user.click(screen.getByRole("button", { name: /^add$/i }))

  expect(mockUpdate).not.toHaveBeenCalled()
  expect(await screen.findByText("Value already exists")).toBeInTheDocument()
})

test("shows error alert when update fails", async () => {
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
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={[]}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  await user.type(screen.getByLabelText(/reference/i), PUB_ID)
  await user.click(screen.getByRole("button", { name: /^add$/i }))

  expect(await screen.findByText(errorMessage)).toBeInTheDocument()
  expect(mockSetOpen).not.toHaveBeenCalled()
})

test("closes dialog without calling update when cancel is clicked", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))
  const mockSetOpen = vi.fn()

  render(
    <MockedProvider mocks={publicationMocks} addTypename={false}>
      <CreatingPublicationForm
        id={TEST_ID}
        publications={[]}
        setOpen={mockSetOpen}
      />
    </MockedProvider>,
  )

  await user.type(screen.getByLabelText(/reference/i), PUB_ID)
  await user.click(screen.getByRole("button", { name: /cancel/i }))

  expect(mockUpdate).not.toHaveBeenCalled()
  expect(mockSetOpen).toHaveBeenCalledWith(false)
})
