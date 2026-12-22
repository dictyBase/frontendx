import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import type { Phenotype, Publication } from "dicty-graphql-schema"
import { DeletePhenotypeDialog } from "../catalog/DeletePhenotypeDialog"

const mockPhenotype: Phenotype = {
  phenotype: "abolished sporulation",
  note: "no spores observed",
  assay: "fruiting body development",
  environment: "on agar",
  publication: {
    id: "11084033",
    title: "Sporulation study",
    journal: "Development",
    pub_date: "2000-11-17T00:00:00.000Z",
    authors: [{ last_name: "Smith" }],
  } as Publication,
}

test("renders confirmation dialog with phenotype details when open", () => {
  render(
    <DeletePhenotypeDialog
      open
      phenotype={mockPhenotype}
      loading={false}
      onConfirm={vi.fn()}
      onClose={vi.fn()}
    />,
  )

  expect(
    screen.getByRole("heading", { name: /delete phenotype/i }),
  ).toBeInTheDocument()
  expect(
    screen.getByText(/are you sure you want to delete this phenotype\?/i),
  ).toBeInTheDocument()
  expect(screen.getByText("abolished sporulation")).toBeInTheDocument()
  expect(screen.getByText(/no spores observed/i)).toBeInTheDocument()
  expect(screen.getByText(/fruiting body development/i)).toBeInTheDocument()
  expect(screen.getByText(/on agar/i)).toBeInTheDocument()
  expect(screen.getByText(/sporulation study/i)).toBeInTheDocument()
})

test("invokes onConfirm when Delete button is clicked and onClose when Cancel is clicked", async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  const onClose = vi.fn()

  render(
    <DeletePhenotypeDialog
      open
      phenotype={mockPhenotype}
      loading={false}
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  )

  await user.click(screen.getByRole("button", { name: /^delete$/i }))
  expect(onConfirm).toHaveBeenCalledTimes(1)

  await user.click(screen.getByRole("button", { name: /^cancel$/i }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test("disables Delete and Cancel buttons while loading", () => {
  render(
    <DeletePhenotypeDialog
      open
      phenotype={mockPhenotype}
      loading
      onConfirm={vi.fn()}
      onClose={vi.fn()}
    />,
  )

  expect(screen.getByRole("button", { name: /^delete$/i })).toBeDisabled()
  expect(screen.getByRole("button", { name: /^cancel$/i })).toBeDisabled()
})
