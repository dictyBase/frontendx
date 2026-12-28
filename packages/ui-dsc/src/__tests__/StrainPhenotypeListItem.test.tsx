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
    screen.queryByRole("button", { name: /edit/i }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole("button", { name: /delete/i }),
  ).not.toBeInTheDocument()
})

test("StrainPhenotypeListItem renders Edit button and invokes onEdit with phenotype data when provided", async () => {
  const user = userEvent.setup()
  const onEdit = vi.fn()

  render(
    <MemoryRouter>
      <StrainPhenotypeListItem data={mockData} onEdit={onEdit} />
    </MemoryRouter>,
  )

  const editButton = screen.getByRole("button", { name: "Edit Test Phenotype" })
  expect(editButton).toBeInTheDocument()
  expect(
    screen.queryByRole("button", { name: /delete/i }),
  ).not.toBeInTheDocument()
  await user.click(editButton)
  expect(onEdit).toHaveBeenCalledWith(mockData)
})

test("StrainPhenotypeListItem renders Delete button and invokes onDelete with phenotype data when provided", async () => {
  const user = userEvent.setup()
  const onDelete = vi.fn()

  render(
    <MemoryRouter>
      <StrainPhenotypeListItem data={mockData} onDelete={onDelete} />
    </MemoryRouter>,
  )

  const deleteButton = screen.getByRole("button", {
    name: "Delete Test Phenotype",
  })
  expect(deleteButton).toBeInTheDocument()
  expect(
    screen.queryByRole("button", { name: /edit/i }),
  ).not.toBeInTheDocument()
  await user.click(deleteButton)
  expect(onDelete).toHaveBeenCalledWith(mockData)
})

test("StrainPhenotypeListItem disables Edit and Delete buttons when disabled is true", () => {
  const onEdit = vi.fn()
  const onDelete = vi.fn()

  render(
    <MemoryRouter>
      <StrainPhenotypeListItem
        data={mockData}
        onEdit={onEdit}
        onDelete={onDelete}
        disabled
      />
    </MemoryRouter>,
  )

  expect(
    screen.getByRole("button", { name: "Edit Test Phenotype" }),
  ).toBeDisabled()
  expect(
    screen.getByRole("button", { name: "Delete Test Phenotype" }),
  ).toBeDisabled()
})
