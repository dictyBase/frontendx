import { useEffect, useState, type SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import { not } from "fp-ts/Predicate"
import { map as Amap, filter as Afilter } from "fp-ts/Array"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { whenNode } from "@dictybase/fp-ts-loom/node"
import { stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { runIO } from "@dictybase/fp-ts-loom/run"
import Stack from "@mui/material/Stack"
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
  /** Whether editing controls (chip deletion and Create button) are disabled */
  disabled?: boolean
}

/**
 * Renders the strain's characteristics as deletable chips with an inline `Create +`
 * button that opens the preloaded `AddingStrainCharacteristic` Autocomplete selector.
 *
 * @param properties - Strain ID, current characteristics array, and optional disabled flag.
 * @returns The rendered EditableStrainCharacteristics component.
 */
const EditableStrainCharacteristics = ({
  id,
  characteristics,
  disabled = false,
}: EditableStrainCharacteristicsProperties) => {
  const [isAdding, setIsAdding] = useState(false)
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
    setIsAdding(nextValue)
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
              disabled={disabled}
            />
          )),
        )}
        {whenNode(not(() => isAdding)(undefined))(() => (
          <CreatableStrainText
            setIsCreating={handleSetIsAdding}
            disabled={disabled}
          />
        ))}
      </Stack>
      {whenNode(isAdding)(() => (
        <AddingStrainCharacteristic
          id={id}
          existingCharacteristics={characteristics}
          optionsPromise={preloadOntologyOptions(url)}
          setIsAdding={handleSetIsAdding}
        />
      ))}
    </Stack>
  )
}

export {
  EditableStrainCharacteristics,
  type EditableStrainCharacteristicsProperties,
}
