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
 * Autocomplete input for selecting a Dicty Environment ontology term from
 * `dicty_environment.json`.
 *
 * @returns The rendered EnvironmentAutocomplete component.
 */
const EnvironmentAutocomplete = () => {
  const {
    field: { value, onChange, onBlur },
    formState: { errors },
  } = useController({ name: "environment" })

  const options = use(
    preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.ENVIRONMENT)),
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

  const fieldError = pipe(errors["environment"], OfromNullable)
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
          name="environment"
          label="Environment"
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

export { EnvironmentAutocomplete }
