/* eslint-disable dot-notation */
import { use, SyntheticEvent } from "react"
import { constVoid, pipe } from "fp-ts/function"
import {
  fromNullable as OfromNullable,
  flatMap as OflatMap,
  getOrElse as OgetOrElse,
  isSome,
  map as Omap,
} from "fp-ts/Option"
import { useController } from "react-hook-form"
import {
  Autocomplete,
  TextField,
  AutocompleteChangeReason,
} from "@mui/material"
import { match } from "ts-pattern"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

/**
 * Autocomplete input for selecting a Dictyostelium Assay ontology term from
 * `dicty_assay.json`.
 *
 * @returns The rendered AssayAutocomplete component.
 */
const AssayAutocomplete = () => {
  const {
    field: { value, onChange, onBlur },
    formState: { errors },
  } = useController({ name: "assay" })

  const options = use(
    preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.ASSAY)),
  )

  const handleAutocompleteChange = (
    _: SyntheticEvent,
    changeValue: string | null,
    reason: AutocompleteChangeReason,
  ) => {
    match(reason)
      .with("selectOption", () => {
        onChange(
          pipe(
            changeValue,
            OfromNullable,
            OgetOrElse(() => ""),
          ),
        )
      })
      .with("clear", () => {
        onChange("")
      })
      .otherwise(constVoid)
  }

  const fieldError = pipe(errors["assay"], OfromNullable)
  const hasError = isSome(fieldError)
  const helperText = pipe(
    fieldError,
    OflatMap(({ message }) => OfromNullable(message)),
    Omap(String),
    OgetOrElse(() => ""),
  )

  return (
    <Autocomplete
      value={value}
      options={options}
      onBlur={onBlur}
      onChange={handleAutocompleteChange}
      getOptionLabel={(option) => option}
      renderInput={(parameters) => (
        <TextField
          {...parameters}
          name="assay"
          label="Assay"
          size="small"
          variant="outlined"
          error={hasError}
          helperText={helperText}
          multiline
        />
      )}
    />
  )
}

export { AssayAutocomplete }
