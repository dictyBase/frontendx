import { test, expect } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { EditableParentalStrain } from "../catalog/EditableParentalStrain"

const mockParent = {
  id: "DBS0350762",
  label: "AX2",
}

test("renders parental strain link and Edit button", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableParentalStrain id="DBS0236123" parent={mockParent} />
      </MemoryRouter>
    </MockedProvider>,
  )

  const link = screen.getByRole("link", { name: "AX2" })
  expect(link).toHaveAttribute("href", "/strains/DBS0350762")
  expect(screen.getByRole("button", { name: /^edit$/i })).toBeInTheDocument()
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
})

test("opens Parental Strain Search Dialog when Edit button is clicked", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableParentalStrain id="DBS0236123" parent={mockParent} />
      </MemoryRouter>
    </MockedProvider>,
  )

  await user.click(screen.getByRole("button", { name: /^edit$/i }))

  expect(screen.getByRole("dialog")).toBeInTheDocument()
  expect(
    screen.getByRole("heading", { name: /select parental strain/i }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/search strains/i)).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
