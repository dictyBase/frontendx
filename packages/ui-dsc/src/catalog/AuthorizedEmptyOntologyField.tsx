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
}

/**
 * Toggles an empty ontology strain field (`genetic_modification` or `mutagenesis_method`)
 * between a Create button and the constrained `EditingOntologyField` selector, preloading
 * the OBO Graph options non-blockingly on mount and transitioning with `useTransition` and `<Suspense>`.
 *
 * @param properties - Strain ID, field key, input label, and ontology filename.
 * @returns The rendered AuthorizedEmptyOntologyField component.
 */
const AuthorizedEmptyOntologyField = ({
  id,
  field,
  label,
  ontologyFile,
}: AuthorizedEmptyOntologyFieldProperties) => {
  const [isCreating, setIsCreating] = useState(false)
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

  const handleSetIsCreating = (nextValue: SetStateAction<boolean>) => {
    startTransition(() => {
      setIsCreating(nextValue)
    })
  }

  return pipe(
    isCreating,
    Bmatch(
      () => <CreatableStrainText setIsCreating={handleSetIsCreating} />,
      () => (
        <Suspense
          fallback={
            <CircularProgress size={20} sx={{ color: "secondary.dark" }} />
          }>
          <EditingOntologyField
            id={id}
            field={field}
            label={label}
            initialValue=""
            optionsPromise={preloadOntologyOptions(url)}
            setIsEditing={handleSetIsCreating}
          />
        </Suspense>
      ),
    ),
  )
}

export {
  AuthorizedEmptyOntologyField,
  type AuthorizedEmptyOntologyFieldProperties,
}
