import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { LinkTag } from "../catalog/LinkTag"

vi.stubEnv("VITE_APP_GENE_PAGE_URL", "https://dictybase.dev/gene")

test("LinkTag renders the item label and gene link", () => {
  render(<LinkTag item="sadA" route="gene" />)
  expect(screen.getByText("sadA")).toBeInTheDocument()
  const link = screen.getByTitle("View gene sadA")
  expect(link).toHaveAttribute("href", "https://dictybase.dev/gene/sadA")
})
