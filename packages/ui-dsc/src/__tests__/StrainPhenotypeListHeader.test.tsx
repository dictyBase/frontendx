import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { StrainPhenotypeListHeader } from "../catalog/StrainPhenotypeListHeader"

test("renders without Actions column by default", () => {
  render(<StrainPhenotypeListHeader />)
  expect(screen.getByText(/Phenotype/)).toBeInTheDocument()
  expect(screen.getByText(/Notes/)).toBeInTheDocument()
  expect(screen.getByText(/Assay/)).toBeInTheDocument()
  expect(screen.queryByText(/Actions/)).not.toBeInTheDocument()
})

test("renders Actions column when editable is true", () => {
  render(<StrainPhenotypeListHeader editable />)
  expect(screen.getByText(/Actions/)).toBeInTheDocument()
})
