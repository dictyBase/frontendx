import { useEffect, useState, type SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"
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
  /** Whether the Create button is disabled */
  disabled?: boolean
}

/**
 * Toggles an empty Strain Characteristics row between a `Create +` button and
 * the constrained `AddingStrainCharacteristic` selector, preloading the
 * OBO Graph options non-blockingly on mount.
 *
 * @param properties - Strain ID and optional disabled flag.
 * @returns The rendered AuthorizedEmptyStrainCharacteristics component.
 */
const AuthorizedEmptyStrainCharacteristics = ({
  id,
  disabled = false,
}: AuthorizedEmptyStrainCharacteristicsProperties) => {
  const [isCreating, setIsCreating] = useState(false)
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
        <AddingStrainCharacteristic
          id={id}
          existingCharacteristics={[]}
          optionsPromise={preloadOntologyOptions(url)}
          setIsAdding={handleSetIsCreating}
        />
      ),
    ),
  )
}

export {
  AuthorizedEmptyStrainCharacteristics,
  type AuthorizedEmptyStrainCharacteristicsProperties,
}
