import { test, expect } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { AuthorizedEmptyDepositor } from "../catalog/AuthorizedEmptyDepositor"

test("renders Create button initially and opens Depositor Search Dialog when clicked", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <AuthorizedEmptyDepositor id="DBS0236123" />
    </MockedProvider>,
  )

  const createButton = screen.getByRole("button", { name: /create/i })
  expect(createButton).toBeInTheDocument()
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

  await user.click(createButton)

  expect(screen.getByRole("dialog")).toBeInTheDocument()
  expect(
    screen.getByRole("heading", { name: /select depositor/i }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText(/search user by email/i)).toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
