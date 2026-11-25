import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { LinkTag, OutgoingGeneLinkTag } from "../catalog/LinkTag"

test("LinkTag renders a link with the given route and item", () => {
  render(<LinkTag item="sadA" route="gene" />)
  const link = screen.getByRole("link", { name: "sadA" })
  expect(link).toHaveAttribute("href", "/gene/sadA")
  expect(link).toHaveAttribute("title", "View gene sadA")
})

test("OutgoingGeneLinkTag renders an outgoing link to dictyBase gene page", () => {
  render(<OutgoingGeneLinkTag item="sadA" />)
  const link = screen.getByRole("link", { name: "sadA" })
  expect(link).toHaveAttribute("href", "https://dictybase.org/gene/sadA")
  expect(link).toHaveAttribute("title", "View gene sadA on dictyBase")
})
