import { vi, expect, test } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { useForm, FormProvider, type Resolver } from "react-hook-form"
import { PhenotypeAutocomplete } from "../catalog/PhenotypeAutocomplete"

type FormValues = {
  phenotype: string
}

const ABERRANT_AGGREGATION = "aberrant aggregation"

const createResolvedPromise = () => {
  const options = [ABERRANT_AGGREGATION, "wild type"]
  const promise = Promise.resolve(options) as Promise<Array<string>> & {
    status?: string
    value?: Array<string>
  }
  promise.status = "fulfilled"
  promise.value = options
  return promise
}

vi.mock("../catalog/useOntologyOptions", async () => {
  const actual = await vi.importActual<
    typeof import("../catalog/useOntologyOptions")
  >("../catalog/useOntologyOptions")
  return {
    ...actual,
    preloadOntologyOptions: () => createResolvedPromise(),
  }
})

const resolver: Resolver<FormValues> = async (values) => ({
  values,
  errors: values.phenotype
    ? {}
    : {
        phenotype: {
          type: "required",
          message: "* Phenotype is required",
        },
      },
})

const WrappedPhenotypeAutocomplete = () => {
  const methods = useForm<FormValues>({
    resolver,
    defaultValues: { phenotype: "" },
  })
  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(() => {})}>
        <PhenotypeAutocomplete />
        <button type="submit">Submit</button>
      </form>
    </FormProvider>
  )
}

test("should render Phenotype autocomplete field with ontology options", async () => {
  render(<WrappedPhenotypeAutocomplete />)
  const input = screen.getByLabelText("* Phenotype")
  expect(input).toBeInTheDocument()

  await userEvent.click(input)
  expect(
    await screen.findByRole("option", { name: ABERRANT_AGGREGATION }),
  ).toBeInTheDocument()
})

test("should select and clear an option in PhenotypeAutocomplete", async () => {
  render(<WrappedPhenotypeAutocomplete />)
  const input = screen.getByLabelText("* Phenotype")
  await userEvent.click(input)

  const option = await screen.findByRole("option", {
    name: ABERRANT_AGGREGATION,
  })
  await userEvent.click(option)
  expect(input).toHaveValue(ABERRANT_AGGREGATION)

  const clearButton = screen.getByTitle("Clear")
  await userEvent.click(clearButton)
  expect(input).toHaveValue("")
})

test("should display validation error helper text when phenotype has an error", async () => {
  render(<WrappedPhenotypeAutocomplete />)
  await userEvent.click(screen.getByRole("button", { name: "Submit" }))
  expect(screen.getByText("* Phenotype is required")).toBeInTheDocument()
})
