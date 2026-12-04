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
import { EditingGeneticModification } from "./EditingGeneticModification"
import { preloadGeneticModificationOptions } from "./useGeneticModificationOptions"

type AuthorizedEmptyGeneticModificationProperties = {
  /** Strain ID */
  id: string
}

const preloadEffect = fromMount(() => {
  preloadGeneticModificationOptions()
})

/**
 * Toggles an empty Genetic Modification row between a Create button and the
 * constrained `EditingGeneticModification` selector, preloading the OBO Graph
 * options non-blockingly on mount and transitioning with `useTransition` and `<Suspense>`.
 *
 * @param properties - Strain ID.
 * @returns The rendered AuthorizedEmptyGeneticModification component.
 */
const AuthorizedEmptyGeneticModification = ({
  id,
}: AuthorizedEmptyGeneticModificationProperties) => {
  const [isCreating, setIsCreating] = useState(false)
  const [, startTransition] = useTransition()

  useEffect(() => pipe(preloadEffect, runIO), [])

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
          <EditingGeneticModification
            id={id}
            initialValue=""
            optionsPromise={preloadGeneticModificationOptions()}
            setIsEditing={handleSetIsCreating}
          />
        </Suspense>
      ),
    ),
  )
}

export {
  AuthorizedEmptyGeneticModification,
  type AuthorizedEmptyGeneticModificationProperties,
}
