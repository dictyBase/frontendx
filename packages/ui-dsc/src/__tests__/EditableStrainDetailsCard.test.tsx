import { test, expect } from "vitest"
import { screen, render, within } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MockedProvider } from "@apollo/client/testing"
import { MemoryRouter } from "react-router-dom"
import { EditableStrainDetailsCard } from "../catalog/EditableStrainDetailsCard"
import { strainWithPhenotype, availableStrain } from "../mocks/mockStrain"

const SYSTEMATIC_NAME_TITLE = "Systematic Name"
const STRAIN_CHARACTERISTICS_TITLE = "Strain Characteristics"
const GENETIC_MODIFICATION_TITLE = "Genetic Modification"
const MUTAGENESIS_METHOD_TITLE = "Mutagenesis Method"
const GENOTYPE_TITLE = "Genotype"

const getDetailRow = (title: string): HTMLLIElement =>
  screen.getByText(title).closest("li") as HTMLLIElement

test("Displays strain details", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={strainWithPhenotype}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(screen.getByText("Strain Descriptor")).toBeVisible()
  expect(screen.getByText("Strain Names")).toBeVisible()
  expect(screen.getByText("Strain Summary")).toBeVisible()
  expect(screen.getByText(SYSTEMATIC_NAME_TITLE)).toBeVisible()
  expect(screen.getByText(STRAIN_CHARACTERISTICS_TITLE)).toBeVisible()
  expect(screen.getByText(GENETIC_MODIFICATION_TITLE)).toBeVisible()
  expect(screen.getByText(MUTAGENESIS_METHOD_TITLE)).toBeVisible()
  expect(screen.getByText("Parental Strain")).toBeVisible()
  expect(screen.getByText("Plasmid")).toBeVisible()
  expect(screen.getByText("Associated Gene(s)")).toBeVisible()
  expect(screen.getByText(GENOTYPE_TITLE)).toBeVisible()
  expect(screen.getByText("Species")).toBeVisible()
  expect(screen.getByText("Depositor")).toBeVisible()
  expect(screen.getByText("Reference(s)")).toBeVisible()
})

test("Renders Edit and Create buttons for strain detail rows", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={strainWithPhenotype}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(
    screen.getAllByRole("button", { name: /^edit$/i }).length,
  ).toBeGreaterThan(0)
  expect(
    screen.getAllByRole("button", { name: /^create$/i }).length,
  ).toBeGreaterThan(0)
})

test("Allows opening inline edit mode for a strain field and canceling without changes", async () => {
  const user = userEvent.setup()

  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={availableStrain}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  const editButtons = screen.getAllByRole("button", { name: /^edit$/i })
  await user.click(editButtons[0])

  const input = screen.getByDisplayValue(availableStrain.label)
  expect(input).toBeInTheDocument()

  await user.clear(input)
  await user.type(input, "modified-label")

  await user.click(screen.getByRole("button", { name: /cancel/i }))

  expect(screen.getByText(availableStrain.label)).toBeInTheDocument()
  expect(screen.queryByDisplayValue("modified-label")).not.toBeInTheDocument()
})

test("Renders gene links and publication references with Edit button", () => {
  const { container } = render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={availableStrain}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(container.querySelector('a[href="/gene/aarA"]')).not.toBeNull()
  expect(screen.getByTestId("publication-display")).toBeInTheDocument()
})

test("Disables editing button for Systematic Name and enables editing controls for Strain Characteristics, Genetic Modification, Mutagenesis Method, and Genotype", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={availableStrain}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  const systematicNameRow = getDetailRow(SYSTEMATIC_NAME_TITLE)
  expect(systematicNameRow).toHaveTextContent(availableStrain.systematic_name)
  expect(
    within(systematicNameRow).getByRole("button", { name: /^edit$/i }),
  ).toBeDisabled()

  const strainCharacteristicsRow = getDetailRow(STRAIN_CHARACTERISTICS_TITLE)
  expect(
    within(strainCharacteristicsRow).getByRole("button", { name: /^create$/i }),
  ).toBeEnabled()

  const geneticModificationRow = getDetailRow(GENETIC_MODIFICATION_TITLE)
  expect(
    within(geneticModificationRow).getByRole("button", { name: /^edit$/i }),
  ).toBeEnabled()

  const mutagenesisMethodRow = getDetailRow(MUTAGENESIS_METHOD_TITLE)
  expect(
    within(mutagenesisMethodRow).getByRole("button", { name: /^edit$/i }),
  ).toBeEnabled()

  const genotypeRow = getDetailRow(GENOTYPE_TITLE)
  expect(
    within(genotypeRow).getByRole("button", { name: /^edit$/i }),
  ).toBeEnabled()
})

test("Enables Create buttons when Strain Characteristics, Genetic Modification, Mutagenesis Method, and Genotype are empty", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={{
            ...availableStrain,
            characteristics: [],
            genetic_modification: "",
            mutagenesis_method: "",
            genotypes: [],
          }}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  const strainCharacteristicsRow = getDetailRow(STRAIN_CHARACTERISTICS_TITLE)
  expect(
    within(strainCharacteristicsRow).getByRole("button", { name: /^create$/i }),
  ).toBeEnabled()

  const geneticModificationRow = getDetailRow(GENETIC_MODIFICATION_TITLE)
  expect(
    within(geneticModificationRow).getByRole("button", { name: /^create$/i }),
  ).toBeEnabled()

  const mutagenesisMethodRow = getDetailRow(MUTAGENESIS_METHOD_TITLE)
  expect(
    within(mutagenesisMethodRow).getByRole("button", { name: /^create$/i }),
  ).toBeEnabled()

  const genotypeRow = getDetailRow(GENOTYPE_TITLE)
  expect(
    within(genotypeRow).getByRole("button", { name: /^create$/i }),
  ).toBeEnabled()
})

test("Displays strain ID in Systematic Name field with disabled Edit button when systematic_name is empty", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={{ ...availableStrain, systematic_name: "" }}
          tabValue={0}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  const systematicNameRow = getDetailRow(SYSTEMATIC_NAME_TITLE)
  expect(systematicNameRow).toHaveTextContent(availableStrain.id)
  expect(
    within(systematicNameRow).getByRole("button", { name: /^edit$/i }),
  ).toBeDisabled()
})

test("If the strain has 0 phenotypes, still renders the `Phenotypes` tab and prominent Add Phenotype option", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={availableStrain}
          tabValue={1}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(screen.getByRole("tab", { name: /phenotypes/i })).toBeInTheDocument()
  expect(
    screen.getByText(/no phenotypes have been added to this strain yet\./i),
  ).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: /add phenotype/i }),
  ).toBeInTheDocument()
})

test("If the strain has 1 or more phenotypes, render a `Phenotypes` tab with disabled row Edit and Delete buttons", () => {
  render(
    <MockedProvider addTypename={false}>
      <MemoryRouter>
        <EditableStrainDetailsCard
          data={strainWithPhenotype}
          tabValue={1}
          setTabValue={() => {}}
        />
      </MemoryRouter>
    </MockedProvider>,
  )

  expect(screen.getByText(/Phenotypes/)).toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: /edit abolished sporulation/i }),
  ).toBeDisabled()
  expect(
    screen.getByRole("button", { name: /delete abolished sporulation/i }),
  ).toBeDisabled()
  expect(screen.getByRole("button", { name: /add phenotype/i })).toBeEnabled()
})
