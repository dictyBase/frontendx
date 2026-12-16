import { test, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MockedProvider } from "@apollo/client/testing"
import { useForm, FormProvider } from "react-hook-form"
import { PublicationReferencePanel } from "../catalog/PublicationReferencePanel"

const WrappedPublicationReferencePanel = () => {
  const methods = useForm({
    defaultValues: {
      publication: "",
    },
  })
  return (
    <MockedProvider addTypename={false}>
      <FormProvider {...methods}>
        <PublicationReferencePanel />
      </FormProvider>
    </MockedProvider>
  )
}

test("renders reference text field and empty publication prompt", () => {
  render(<WrappedPublicationReferencePanel />)

  expect(screen.getByLabelText(/reference/i)).toBeInTheDocument()
  expect(screen.getByText("Enter a Publication ID")).toBeInTheDocument()
})
