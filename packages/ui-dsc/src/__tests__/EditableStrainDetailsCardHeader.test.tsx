import { vi, test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { EditableStrainDetailsCardHeader } from "../catalog/EditableStrainDetailsCardHeader"
import { fees } from "../fees"

const handleChangeSpy = vi.fn()
const baseProperties = {
  value: 0,
  handleChange: handleChangeSpy,
  phenotypeLength: 0,
  cartData: {
    __typename: "Strain" as const,
    id: "DBS123456",
    label: "test1",
    summary: "this is the best test strain in the world",
    fee: fees.STRAIN_FEE,
    in_stock: true,
  },
}

test("always renders both Strain Details and Phenotypes tabs even when phenotypeLength is 0", () => {
  render(<EditableStrainDetailsCardHeader {...baseProperties} />)

  const tabs = screen.getAllByRole("tab")
  expect(tabs).toHaveLength(2)
  expect(
    screen.getByRole("tab", { name: "Strain Details" }),
  ).toBeInTheDocument()
  expect(screen.getByRole("tab", { name: "Phenotypes 0" })).toBeInTheDocument()
})

test("renders Phenotypes tab with count when phenotypeLength > 0 and calls handleChange on click", async () => {
  const user = userEvent.setup()
  render(
    <EditableStrainDetailsCardHeader {...baseProperties} phenotypeLength={3} />,
  )

  const phenotypeTab = screen.getByRole("tab", { name: "Phenotypes 3" })
  expect(phenotypeTab).toBeInTheDocument()

  await user.click(phenotypeTab)
  expect(handleChangeSpy).toHaveBeenCalledTimes(1)
})
