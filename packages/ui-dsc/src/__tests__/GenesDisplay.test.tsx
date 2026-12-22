import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { Gene } from "dicty-graphql-schema"
import { GenesDisplay } from "../catalog/GenesDisplay"

vi.stubEnv("VITE_APP_GENE_PAGE_URL", "https://dictybase.dev/gene")

test("renders a LinkTag with a link for every gene", () => {
  const genes = [
    { id: "DDB_G123456", name: "sadA" },
    { id: "DDB_9882111", name: "gflB" },
  ] as Array<Gene>
  render(<GenesDisplay genes={genes} />)
  expect(screen.getByText("sadA")).toBeInTheDocument()
  expect(screen.getByText("gflB")).toBeInTheDocument()
  const links = screen.getAllByRole("link")
  expect(links).toHaveLength(2)
  expect(links[0]).toHaveAttribute("href", "https://dictybase.dev/gene/sadA")
  expect(links[1]).toHaveAttribute("href", "https://dictybase.dev/gene/gflB")
})

test("renders no LinkTags if gene list is empty", () => {
  const genes = [] as Array<Gene>
  render(<GenesDisplay genes={genes} />)
  const links = screen.queryByRole("link")
  expect(links).not.toBeInTheDocument()
})
