import { test, expect } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { AuthorizedEmptyPublicationList } from "../catalog/AuthorizedEmptyPublicationList"

test("renders Create button initially and opens Reference Editor Dialog when clicked", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <AuthorizedEmptyPublicationList id="DBS0236123" />
    </MockedProvider>,
  )

  const createButton = screen.getByRole("button", { name: /create/i })
  expect(createButton).toBeInTheDocument()
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

  await user.click(createButton)

  expect(screen.getByRole("dialog")).toBeInTheDocument()
  expect(
    screen.getByRole("heading", { name: /edit references/i }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/reference/i)).toBeInTheDocument()
  expect(screen.getByText("Enter a Publication ID")).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
