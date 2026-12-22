import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { Phenotype, Publication } from "dicty-graphql-schema"
import { MemoryRouter } from "react-router-dom"
import { StrainPhenotypeListItem } from "../catalog/StrainPhenotypeListItem"

const mockData: Phenotype = {
  phenotype: "Test Phenotype",
  note: "Test Note",
  assay: "Test Assay",
  environment: "Test Environment",
  publication: {
    id: "1",
    title: "Test Publication",
  } as Publication,
}

test("StrainPhenotypeListItem component renders correctly", () => {
  render(
    <MemoryRouter>
      <StrainPhenotypeListItem data={mockData} />
    </MemoryRouter>,
  )

  const phenotypeLink = screen.getByRole("link", { name: "Test Phenotype" })
  expect(phenotypeLink).toBeInTheDocument()
  expect(phenotypeLink).toHaveAttribute(
    "href",
    "/catalog?entity=strain&q=Test+Phenotype",
  )

  const note = screen.getByText("Test Note")
  expect(note).toBeInTheDocument()

  const assay = screen.getByText(
    (_, node) => node?.textContent === "Assay: Test Assay",
  )
  expect(assay).toBeInTheDocument()

  const environment = screen.getByText(
    (_, node) => node?.textContent === "Environment: Test Environment",
  )
  expect(environment).toBeInTheDocument()

  const publicationTitle = screen.getByText(/Test Publication/)
  expect(publicationTitle).toBeInTheDocument()
  expect(
    screen.queryByRole("button", { name: /delete phenotype/i }),
  ).not.toBeInTheDocument()
})

test("renders delete button and invokes onDelete with phenotype data when onDelete is provided", async () => {
  const user = userEvent.setup()
  const onDelete = vi.fn()

  render(
    <MemoryRouter>
      <StrainPhenotypeListItem data={mockData} onDelete={onDelete} />
    </MemoryRouter>,
  )

  const deleteButton = screen.getByRole("button", {
    name: /delete phenotype test phenotype/i,
  })
  expect(deleteButton).toBeInTheDocument()
  expect(screen.getByTestId("CancelIcon")).toBeInTheDocument()

  await user.click(deleteButton)
  expect(onDelete).toHaveBeenCalledWith(mockData)
})
