import { vi, expect, test } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { useForm, FormProvider, type Resolver } from "react-hook-form"
import { AssayAutocomplete } from "../catalog/AssayAutocomplete"

type FormValues = {
  assay: string
}

const WESTERN_BLOT = "Western blot"

const createResolvedPromise = () => {
  const options = [WESTERN_BLOT, "Northern blot"]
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
  errors: values.assay
    ? {}
    : { assay: { type: "required", message: "Assay is required" } },
})

const WrappedAssayAutocomplete = () => {
  const methods = useForm<FormValues>({
    resolver,
    defaultValues: { assay: "" },
  })
  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(() => {})}>
        <AssayAutocomplete />
        <button type="submit">Submit</button>
      </form>
    </FormProvider>
  )
}

test("should render Assay autocomplete field with ontology options", async () => {
  render(<WrappedAssayAutocomplete />)
  const input = screen.getByLabelText("Assay")
  expect(input).toBeInTheDocument()

  await userEvent.click(input)
  expect(
    await screen.findByRole("option", { name: WESTERN_BLOT }),
  ).toBeInTheDocument()
})

test("should select and clear an option in AssayAutocomplete", async () => {
  render(<WrappedAssayAutocomplete />)
  const input = screen.getByLabelText("Assay")
  await userEvent.click(input)

  const option = await screen.findByRole("option", { name: WESTERN_BLOT })
  await userEvent.click(option)
  expect(input).toHaveValue(WESTERN_BLOT)

  const clearButton = screen.getByTitle("Clear")
  await userEvent.click(clearButton)
  expect(input).toHaveValue("")
})

test("should display validation error helper text when assay has an error", async () => {
  render(<WrappedAssayAutocomplete />)
  await userEvent.click(screen.getByRole("button", { name: "Submit" }))
  expect(screen.getByText("Assay is required")).toBeInTheDocument()
})
