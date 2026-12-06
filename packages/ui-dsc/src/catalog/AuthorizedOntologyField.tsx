import {
  Suspense,
  useEffect,
  useState,
  useTransition,
  type SetStateAction,
} from "react"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"
import CircularProgress from "@mui/material/CircularProgress"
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
}

/**
 * Toggles a populated ontology strain field (`genetic_modification` or `mutagenesis_method`)
 * between read mode and the constrained `EditingOntologyField` selector, preloading
 * the OBO Graph options non-blockingly on mount and transitioning with `useTransition` and `<Suspense>`.
 *
 * @param properties - Strain ID, field key, input label, ontology filename, and current value.
 * @returns The rendered AuthorizedOntologyField component.
 */
const AuthorizedOntologyField = ({
  id,
  field,
  label,
  ontologyFile,
  value,
}: AuthorizedOntologyFieldProperties) => {
  const [isEditing, setIsEditing] = useState(false)
  const [, startTransition] = useTransition()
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
    startTransition(() => {
      setIsEditing(nextValue)
    })
  }

  return pipe(
    isEditing,
    Bmatch(
      () => (
        <EditableStrainText setIsEditing={handleSetIsEditing} text={value} />
      ),
      () => (
        <Suspense
          fallback={
            <CircularProgress size={20} sx={{ color: "secondary.dark" }} />
          }>
          <EditingOntologyField
            id={id}
            field={field}
            label={label}
            initialValue={value}
            optionsPromise={preloadOntologyOptions(url)}
            setIsEditing={handleSetIsEditing}
          />
        </Suspense>
      ),
    ),
  )
}

export { AuthorizedOntologyField, type AuthorizedOntologyFieldProperties }
