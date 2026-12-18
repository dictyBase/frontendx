import { useEffect, useState, type SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"
import { CreatableStrainText } from "./CreatableStrainText"
import {
  EditingOntologyField,
  type StrainOntologyScalarField,
} from "./EditingOntologyField"
import {
  type OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

type AuthorizedEmptyOntologyFieldProperties = {
  /** Strain ID */
  id: string
  /** Strain scalar ontology field key */
  field: StrainOntologyScalarField
  /** Display label for the Autocomplete input */
  label: string
  /** Ontology JSON file name */
  ontologyFile: OntologyFile | string
  /** Whether the Create button is disabled */
  disabled?: boolean
}

/**
 * Toggles an empty ontology strain field (`genetic_modification` or `mutagenesis_method`)
 * between a Create button and the constrained `EditingOntologyField` selector, preloading
 * the OBO Graph options non-blockingly on mount.
 *
 * @param properties - Strain ID, field key, input label, ontology filename, and disabled flag.
 * @returns The rendered AuthorizedEmptyOntologyField component.
 */
const AuthorizedEmptyOntologyField = ({
  id,
  field,
  label,
  ontologyFile,
  disabled = false,
}: AuthorizedEmptyOntologyFieldProperties) => {
  const [isCreating, setIsCreating] = useState(false)
  const url = getOntologyJsonUrl(ontologyFile)

  useEffect(
    () =>
      pipe(
        fromMount(() => {
          preloadOntologyOptions(url)
        }),
        runIO,
      ),
    [url],
  )

  const handleSetIsCreating = (nextValue: SetStateAction<boolean>) => {
    setIsCreating(nextValue)
  }

  return pipe(
    isCreating,
    Bmatch(
      () => (
        <CreatableStrainText
          setIsCreating={handleSetIsCreating}
          disabled={disabled}
        />
      ),
      () => (
        <EditingOntologyField
          id={id}
          field={field}
          label={label}
          initialValue=""
          optionsPromise={preloadOntologyOptions(url)}
          setIsEditing={handleSetIsCreating}
        />
      ),
    ),
  )
}

export {
  AuthorizedEmptyOntologyField,
  type AuthorizedEmptyOntologyFieldProperties,
}
