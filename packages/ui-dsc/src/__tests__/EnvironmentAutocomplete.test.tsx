import { vi, expect, test } from "vitest"
import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { useForm, FormProvider, type Resolver } from "react-hook-form"
import { EnvironmentAutocomplete } from "../catalog/EnvironmentAutocomplete"

type FormValues = {
  environment: string
}

const CAFFEINE_ENV = "in the presence of caffeine"

const createResolvedPromise = () => {
  const options = [CAFFEINE_ENV, "in darkness"]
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
  errors: values.environment
    ? {}
    : {
        environment: {
          type: "required",
          message: "Environment is required",
        },
      },
})

const WrappedEnvironmentAutocomplete = () => {
  const methods = useForm<FormValues>({
    resolver,
    defaultValues: { environment: "" },
  })
  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(() => {})}>
        <EnvironmentAutocomplete />
        <button type="submit">Submit</button>
      </form>
    </FormProvider>
  )
}

test("should render Environment autocomplete field with ontology options", async () => {
  render(<WrappedEnvironmentAutocomplete />)
  const input = screen.getByLabelText("Environment")
  expect(input).toBeInTheDocument()

  await userEvent.click(input)
  expect(
    await screen.findByRole("option", { name: CAFFEINE_ENV }),
  ).toBeInTheDocument()
})

test("should select and clear an option in EnvironmentAutocomplete", async () => {
  render(<WrappedEnvironmentAutocomplete />)
  const input = screen.getByLabelText("Environment")
  await userEvent.click(input)

  const option = await screen.findByRole("option", {
    name: CAFFEINE_ENV,
  })
  await userEvent.click(option)
  expect(input).toHaveValue(CAFFEINE_ENV)

  const clearButton = screen.getByTitle("Clear")
  await userEvent.click(clearButton)
  expect(input).toHaveValue("")
})

test("should display validation error helper text when environment has an error", async () => {
  render(<WrappedEnvironmentAutocomplete />)
  await userEvent.click(screen.getByRole("button", { name: "Submit" }))
  expect(screen.getByText("Environment is required")).toBeInTheDocument()
})
