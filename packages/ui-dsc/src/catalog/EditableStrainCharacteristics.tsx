import {
  Suspense,
  useEffect,
  useState,
  useTransition,
  type SetStateAction,
} from "react"
import { pipe } from "fp-ts/function"
import { not } from "fp-ts/Predicate"
import { map as Amap, filter as Afilter } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { runIO } from "@dictybase/fp-ts-loom/run"
import Stack from "@mui/material/Stack"
import CircularProgress from "@mui/material/CircularProgress"
import { useAuthorizedUpdateStrain } from "./useAuthorizedUpdateStrain"
import { DeletableChip } from "./DeletableChip"
import { CreatableStrainText } from "./CreatableStrainText"
import { AddingStrainCharacteristic } from "./AddingStrainCharacteristic"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

type EditableStrainCharacteristicsProperties = {
  /** Strain ID */
  id: string
  /** Current list of strain characteristics */
  characteristics: Array<string>
}

/**
 * Renders the strain's characteristics as deletable chips alongside a Create
 * button that transitions (via `useTransition` and `<Suspense>`) to the
 * preloaded `AddingStrainCharacteristic` Autocomplete selector.
 *
 * @param properties - Strain ID and current characteristics array.
 * @returns The rendered EditableStrainCharacteristics component.
 */
const EditableStrainCharacteristics = ({
  id,
  characteristics,
}: EditableStrainCharacteristicsProperties) => {
  const [isAdding, setIsAdding] = useState(false)
  const [, startTransition] = useTransition()
  const update = useAuthorizedUpdateStrain()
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

  const handleSetIsAdding = (nextValue: SetStateAction<boolean>) => {
    startTransition(() => {
      setIsAdding(nextValue)
    })
  }

  const handleDelete = (value: string) =>
    pipe(characteristics, Afilter(not(stringEq(value))), (filteredList) =>
      update(id, { characteristics: filteredList }),
    )

  return (
    <Stack direction="column" spacing={1}>
      <Stack
        direction="row"
        alignItems="center"
        flexWrap="wrap"
        spacing={1}
        rowGap={1}>
        {pipe(
          characteristics,
          Amap((characteristic) => (
            <DeletableChip
              key={characteristic}
              label={characteristic}
              handleDelete={handleDelete}
            />
          )),
        )}
      </Stack>
      {pipe(
        isAdding,
        Bmatch(
          () => (
            <Stack direction="row" alignItems="center">
              <CreatableStrainText setIsCreating={handleSetIsAdding} />
            </Stack>
          ),
          () => (
            <Suspense
              fallback={
                <CircularProgress size={20} sx={{ color: "secondary.dark" }} />
              }>
              <AddingStrainCharacteristic
                id={id}
                existingCharacteristics={characteristics}
                optionsPromise={preloadOntologyOptions(url)}
                setIsAdding={handleSetIsAdding}
              />
            </Suspense>
          ),
        ),
      )}
    </Stack>
  )
}

export {
  EditableStrainCharacteristics,
  type EditableStrainCharacteristicsProperties,
}
