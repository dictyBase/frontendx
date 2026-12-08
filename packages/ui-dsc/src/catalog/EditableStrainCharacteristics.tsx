import { useEffect, useState, type SetStateAction } from "react"
import { pipe } from "fp-ts/function"
import { not } from "fp-ts/Predicate"
import { map as Amap, filter as Afilter } from "fp-ts/Array"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { whenNode } from "@dictybase/fp-ts-loom/node"
import { stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { runIO } from "@dictybase/fp-ts-loom/run"
import Stack from "@mui/material/Stack"
import IconButton from "@mui/material/IconButton"
import AddIcon from "@mui/icons-material/Add"
import { useAuthorizedUpdateStrain } from "./useAuthorizedUpdateStrain"
import { DeletableChip } from "./DeletableChip"
import { AddingStrainCharacteristic } from "./AddingStrainCharacteristic"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

const BUTTON_COLOR = "primary.main"

type EditableStrainCharacteristicsProperties = {
  /** Strain ID */
  id: string
  /** Current list of strain characteristics */
  characteristics: Array<string>
}

/**
 * Renders the strain's characteristics as deletable chips with an inline `+`
 * button that opens the preloaded `AddingStrainCharacteristic` Autocomplete selector.
 *
 * @param properties - Strain ID and current characteristics array.
 * @returns The rendered EditableStrainCharacteristics component.
 */
const EditableStrainCharacteristics = ({
  id,
  characteristics,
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

  const handleOpenAdd = () => {
    setIsAdding(true)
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
        {whenNode(not(() => isAdding)(undefined))(() => (
          <IconButton
            onClick={handleOpenAdd}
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
