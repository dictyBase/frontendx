import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { LinkTag } from "../catalog/LinkTag"

vi.stubEnv("VITE_APP_GENE_PAGE_URL", "https://dictybase.dev/gene")

test("LinkTag renders the item label and both internal and outgoing dictyBase links", () => {
  render(<LinkTag item="sadA" route="gene" />)
  expect(screen.getByText("sadA")).toBeInTheDocument()
  const internalLink = screen.getByTitle("View gene sadA")
  expect(internalLink).toHaveAttribute("href", "/gene/sadA")
  const outgoingLink = screen.getByTitle("View gene sadA on dictyBase")
  expect(outgoingLink).toHaveAttribute(
    "href",
    "https://dictybase.dev/gene/sadA",
  )
})
