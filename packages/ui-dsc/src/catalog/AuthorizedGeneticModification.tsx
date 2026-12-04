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
import { EditingGeneticModification } from "./EditingGeneticModification"
import { preloadGeneticModificationOptions } from "./useGeneticModificationOptions"

type AuthorizedGeneticModificationProperties = {
  /** Strain ID */
  id: string
  /** Current genetic modification value */
  value: string
}

const preloadEffect = fromMount(() => {
  preloadGeneticModificationOptions()
})

/**
 * Toggles a populated Genetic Modification row between read mode and the
 * constrained `EditingGeneticModification` selector, preloading the OBO Graph
 * options non-blockingly on mount and transitioning with `useTransition` and `<Suspense>`.
 *
 * @param properties - Strain ID and current genetic modification string.
 * @returns The rendered AuthorizedGeneticModification component.
 */
const AuthorizedGeneticModification = ({
  id,
  value,
}: AuthorizedGeneticModificationProperties) => {
  const [isEditing, setIsEditing] = useState(false)
  const [, startTransition] = useTransition()

  useEffect(() => pipe(preloadEffect, runIO), [])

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
          <EditingGeneticModification
            id={id}
            initialValue={value}
            optionsPromise={preloadGeneticModificationOptions()}
            setIsEditing={handleSetIsEditing}
          />
        </Suspense>
      ),
    ),
  )
}

export {
  AuthorizedGeneticModification,
  type AuthorizedGeneticModificationProperties,
}
