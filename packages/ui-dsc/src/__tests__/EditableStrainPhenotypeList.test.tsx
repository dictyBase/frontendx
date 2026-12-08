import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { Phenotype } from "dicty-graphql-schema"
import { EditableStrainPhenotypeList } from "../catalog/EditableStrainPhenotypeList"
import { strainWithPhenotype } from "../mocks/mockStrain"

test("displays prominent empty state and Add Phenotype button when phenotypes array is empty", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList strainId="DBS0236123" phenotypes={[]} />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(
    screen.getByText(/no phenotypes have been added to this strain yet\./i),
  ).toBeInTheDocument()
  const addButton = screen.getByRole("button", { name: /add phenotype/i })
  expect(addButton).toBeInTheDocument()

  await user.click(addButton)
  expect(
    screen.getByRole("heading", { name: /add phenotype/i }),
  ).toBeInTheDocument()
})

test("displays phenotype list items and Add Phenotype button when phenotypes exist", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainPhenotypeList
          strainId={strainWithPhenotype.id}
          phenotypes={strainWithPhenotype.phenotypes as Array<Phenotype>}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(screen.getByText("abolished sporulation")).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: /add phenotype/i }),
  ).toBeInTheDocument()
})
