import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { Gene } from "dicty-graphql-schema"
import { GenesDisplay } from "../catalog/GenesDisplay"

test("renders default and outgoing LinkTags for every gene", () => {
  const genes = [
    { id: "DDB_G123456", name: "sadA" },
    { id: "DDB_9882111", name: "gflB" },
  ] as Array<Gene>
  render(<GenesDisplay genes={genes} />)
  const links = screen.getAllByRole("link")
  expect(links).toHaveLength(4)
  expect(links[0]).toHaveTextContent(/sadA/)
  expect(links[0]).toHaveAttribute("href", "/gene/sadA")
  expect(links[1]).toHaveTextContent(/sadA/)
  expect(links[1]).toHaveAttribute("href", "https://dictybase.org/gene/sadA")
  expect(links[2]).toHaveTextContent(/gflB/)
  expect(links[2]).toHaveAttribute("href", "/gene/gflB")
  expect(links[3]).toHaveTextContent(/gflB/)
  expect(links[3]).toHaveAttribute("href", "https://dictybase.org/gene/gflB")
})

test("renders no LinkTags if gene list is empty", () => {
  const genes = [] as Array<Gene>
  render(<GenesDisplay genes={genes} />)
  const links = screen.queryByRole("link")
  expect(links).not.toBeInTheDocument()
})
