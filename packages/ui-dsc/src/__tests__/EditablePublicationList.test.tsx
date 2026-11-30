import { vi, test, expect, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { right as TEright } from "fp-ts/TaskEither"
import { EditablePublicationList } from "../catalog/EditablePublicationList"
import { PublicationItem } from "../catalog/CreatingPublicationForm"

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

const mockPublications: Array<PublicationItem> = [
  {
    id: "11084033",
    pub_date: "2000-11-17T00:00:00.000Z",
    title: "Myosin I phosphorylation is increased by chemotactic stimulation.",
    journal: "The Journal of biological chemistry",
    volume: "276",
    pages: "5235-5239",
    doi: "10.1074/jbc.m008319200",
    authors: [{ last_name: "Gliksman" }],
  },
]

test("renders publication display and single Edit button", () => {
  mockUpdate.mockReturnValue(TEright({}))

  render(
    <MockedProvider addTypename={false}>
      <EditablePublicationList
        id="DBS0236123"
        publications={mockPublications}
      />
    </MockedProvider>,
  )

  expect(screen.getByTestId("publication-display")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^edit$/i })).toBeInTheDocument()
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
})

test("opens Reference Editor Dialog when Edit button is clicked, allowing adding and deleting publications", async () => {
  const user = userEvent.setup()
  mockUpdate.mockReturnValue(TEright({}))

  render(
    <MockedProvider addTypename={false}>
      <EditablePublicationList
        id="DBS0236123"
        publications={mockPublications}
      />
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /^edit$/i }))

  expect(screen.getByRole("dialog")).toBeInTheDocument()
  expect(
    screen.getByRole("heading", { name: /edit references/i }),
  ).toBeInTheDocument()
  expect(screen.getByRole("button", { name: /^delete$/i })).toBeInTheDocument()

  const referenceInput = screen.getByLabelText(/reference/i)
  await user.type(referenceInput, "99999999")
  await user.click(screen.getByRole("button", { name: /^add$/i }))

  expect(mockUpdate).toHaveBeenCalledWith("DBS0236123", {
    publications: ["11084033", "99999999"],
  })
})
