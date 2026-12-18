import { useEffect, useState, type SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"
import { EditableStrainText } from "./EditableStrainText"
import {
  EditingOntologyField,
  type StrainOntologyScalarField,
} from "./EditingOntologyField"
import {
  type OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

type AuthorizedOntologyFieldProperties = {
  /** Strain ID */
  id: string
  /** Strain scalar ontology field key */
  field: StrainOntologyScalarField
  /** Display label for the Autocomplete input */
  label: string
  /** Ontology JSON file name */
  ontologyFile: OntologyFile | string
  /** Current value of the field */
  value: string
  /** Whether the Edit button is disabled */
  disabled?: boolean
}

/**
 * Toggles a populated ontology strain field (`genetic_modification` or `mutagenesis_method`)
 * between read mode and the constrained `EditingOntologyField` selector, preloading
 * the OBO Graph options non-blockingly on mount.
 *
 * @param properties - Strain ID, field key, input label, ontology filename, current value, and disabled flag.
 * @returns The rendered AuthorizedOntologyField component.
 */
const AuthorizedOntologyField = ({
  id,
  field,
  label,
  ontologyFile,
  value,
  disabled = false,
}: AuthorizedOntologyFieldProperties) => {
  const [isEditing, setIsEditing] = useState(false)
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

  const handleSetIsEditing = (nextValue: SetStateAction<boolean>) => {
    setIsEditing(nextValue)
  }

  return pipe(
    isEditing,
    Bmatch(
      () => (
        <EditableStrainText
          setIsEditing={handleSetIsEditing}
          text={value}
          disabled={disabled}
        />
      ),
      () => (
        <EditingOntologyField
          id={id}
          field={field}
          label={label}
          initialValue={value}
          optionsPromise={preloadOntologyOptions(url)}
          setIsEditing={handleSetIsEditing}
        />
      ),
    ),
  )
}

export { AuthorizedOntologyField, type AuthorizedOntologyFieldProperties }
