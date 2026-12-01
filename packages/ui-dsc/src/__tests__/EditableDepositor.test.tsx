import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MockedProvider } from "@apollo/client/testing"
import { EditableDepositor } from "../catalog/EditableDepositor"

const DEPOSITOR_NAME = "Adrian Harwood"

test("renders depositor name and disabled Edit button", () => {
  render(
    <MockedProvider addTypename={false}>
      <EditableDepositor id="DBS0236123" depositorName={DEPOSITOR_NAME} />
    </MockedProvider>,
  )

  expect(screen.getByText(DEPOSITOR_NAME)).toBeInTheDocument()
  const editButton = screen.getByRole("button", { name: /^edit$/i })
  expect(editButton).toBeInTheDocument()
  expect(editButton).toBeDisabled()
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
})
