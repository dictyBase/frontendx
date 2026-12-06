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
import { AddingStrainCharacteristic } from "./AddingStrainCharacteristic"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

type AuthorizedEmptyStrainCharacteristicsProperties = {
  /** Strain ID */
  id: string
}

/**
 * Toggles an empty Strain Characteristics row between a Create button and
 * the constrained `AddingStrainCharacteristic` selector, preloading the
 * OBO Graph options non-blockingly on mount.
 *
 * @param properties - Strain ID.
 * @returns The rendered AuthorizedEmptyStrainCharacteristics component.
 */
const AuthorizedEmptyStrainCharacteristics = ({
  id,
}: AuthorizedEmptyStrainCharacteristicsProperties) => {
  const [isCreating, setIsCreating] = useState(false)
  const [, startTransition] = useTransition()
  const url = getOntologyJsonUrl(OntologyFile.STRAIN_CHARACTERISTICS)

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
          <AddingStrainCharacteristic
            id={id}
            existingCharacteristics={[]}
            optionsPromise={preloadOntologyOptions(url)}
            setIsAdding={handleSetIsCreating}
          />
        </Suspense>
      ),
    ),
  )
}

export {
  AuthorizedEmptyStrainCharacteristics,
  type AuthorizedEmptyStrainCharacteristicsProperties,
}
