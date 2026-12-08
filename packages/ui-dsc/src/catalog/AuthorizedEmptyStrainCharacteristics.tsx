import { useEffect, useState, type SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO } from "@dictybase/fp-ts-loom/run"
import IconButton from "@mui/material/IconButton"
import AddIcon from "@mui/icons-material/Add"
import { AddingStrainCharacteristic } from "./AddingStrainCharacteristic"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

const BUTTON_COLOR = "primary.main"

type AuthorizedEmptyStrainCharacteristicsProperties = {
  /** Strain ID */
  id: string
}

/**
 * Toggles an empty Strain Characteristics row between a `+` button and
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

  const handleOpenCreate = () => {
    setIsCreating(true)
  }

  return pipe(
    isCreating,
    Bmatch(
      () => (
        <IconButton
          onClick={handleOpenCreate}
          sx={{
            bgcolor: BUTTON_COLOR,
            borderRadius: "50%",
            boxShadow: 2,
            width: 36,
            height: 36,
            "&:hover": {
              bgcolor: "primary.dark",
            },
            "&:focus-visible": {
              outline: "2px solid",
              outlineColor: BUTTON_COLOR,
              outlineOffset: 2,
            },
          }}
          aria-label="Add new tag">
          <AddIcon sx={{ fontSize: 20 }} />
        </IconButton>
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
