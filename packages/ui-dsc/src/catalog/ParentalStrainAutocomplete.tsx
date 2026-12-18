import { useState, type SyntheticEvent } from "react"
import { constVoid, identity, pipe } from "fp-ts/function"
import { trim as Strim } from "fp-ts/string"
import { map as Amap } from "fp-ts/Array"
import {
  type Option,
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  map as Omap,
  none,
  some,
  toNullable as OtoNullable,
} from "fp-ts/Option"
import { match as Bmatch } from "fp-ts/boolean"
import { when } from "@dictybase/fp-ts-loom/handler"
import { minStringLength } from "@dictybase/fp-ts-loom/predicate/ord"
import { match, P } from "ts-pattern"
import Autocomplete, {
  type AutocompleteChangeReason,
  type AutocompleteInputChangeReason,
} from "@mui/material/Autocomplete"
import CircularProgress from "@mui/material/CircularProgress"
import TextField from "@mui/material/TextField"
import { StockEntityType, useSearchStocksLazyQuery } from "dicty-graphql-schema"

type ParentalStrainOption = {
  id: string
  label: string
}

type ParentalStrainAutocompleteProperties = {
  /** Selected parental strain ID */
  value: string
  /** Callback invoked with the selected strain ID (or `""` when cleared) */
  onChange: (strainId: string) => void
  /** Whether the input is disabled */
  disabled?: boolean
}

const isNonEmptyQuery = minStringLength(1)

/**
 * Formats a `ParentalStrainOption` into `"(strain id) strain label"`.
 *
 * @param option - Strain option containing `id` and `label`.
 * @returns Formatted option label string.
 */
const formatParentalStrainOptionLabel = (
  option: ParentalStrainOption,
): string => `(${option.id}) ${option.label}`

/**
 * Autocomplete field that searches existing strains via `useSearchStocksLazyQuery`,
 * displays each option as `"(strain id) strain label"`, and sets the input value
 * to the selected strain's ID.
 *
 * @param properties - Current strain ID value, change handler, and disabled state.
 * @returns The rendered ParentalStrainAutocomplete component.
 */
const ParentalStrainAutocomplete = ({
  value,
  onChange,
  disabled = false,
}: ParentalStrainAutocompleteProperties) => {
  const [inputValue, setInputValue] = useState(value)
  const [selectedOption, setSelectedOption] =
    useState<Option<ParentalStrainOption>>(none)
  const [searchStocks, { data, loading }] = useSearchStocksLazyQuery()

  const triggerSearch = pipe((query: string) => {
    searchStocks({
      variables: {
        query,
        entity: StockEntityType.Strain,
      },
    })
  }, when(isNonEmptyQuery))

  const options: Array<ParentalStrainOption> = match(data)
    .with(
      {
        searchStocks: {
          results: P.select(P.array({ id: P.string, stock_label: P.string })),
        },
      },
      (results) =>
        pipe(
          results,
          Amap((strain) => ({
            id: strain.id,
            label: strain.stock_label,
          })),
        ),
    )
    .otherwise(() => [])

  const handleAutocompleteChange = (
    _: SyntheticEvent,
    nextOption: ParentalStrainOption | null,
    reason: AutocompleteChangeReason,
  ) => {
    match(reason)
      .with("selectOption", () => {
        const option = pipe(nextOption, OfromNullable)
        const nextId = pipe(
          option,
          Omap(({ id }) => id),
          OgetOrElse(() => ""),
        )
        const nextLabel = pipe(
          option,
          Omap(formatParentalStrainOptionLabel),
          OgetOrElse(() => ""),
        )
        setSelectedOption(option)
        setInputValue(nextLabel)
        onChange(nextId)
      })
      .with("clear", () => {
        setSelectedOption(none)
        setInputValue("")
        onChange("")
      })
      .otherwise(constVoid)
  }

  const handleInputChange = (
    _: SyntheticEvent,
    nextInputValue: string,
    reason: AutocompleteInputChangeReason,
  ) => {
    match(reason)
      .with("input", () => {
        setSelectedOption(none)
        setInputValue(nextInputValue)
        onChange("")
        triggerSearch(Strim(nextInputValue))
      })
      .with("reset", () => {
        setInputValue(nextInputValue)
      })
      .with("clear", () => {
        setSelectedOption(none)
        setInputValue("")
        onChange("")
      })
      .otherwise(constVoid)
  }

  const endAdornment = pipe(
    loading,
    Bmatch(
      () => <></>,
      () => <CircularProgress size="1rem" />,
    ),
  )

  const resolvedValue = pipe(selectedOption, Omap(identity), (currentOption) =>
    match({ currentOption, value })
      .with({ currentOption: { _tag: "Some" } }, () =>
        OtoNullable(currentOption),
      )
      .with({ value: P.when(isNonEmptyQuery) }, () =>
        OtoNullable(some({ id: value, label: "" })),
      )
      .otherwise(() => OtoNullable(none)),
  )

  return (
    <Autocomplete
      value={resolvedValue}
      inputValue={inputValue}
      options={options}
      disabled={disabled}
      filterOptions={identity}
      getOptionLabel={formatParentalStrainOptionLabel}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      onChange={handleAutocompleteChange}
      onInputChange={handleInputChange}
      renderInput={(parameters) => (
        <TextField
          {...parameters}
          fullWidth
          name="parent"
          label="Parental Strain"
          InputProps={{
            ...parameters.InputProps,
            endAdornment: (
              <>
                {endAdornment}
                {parameters.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  )
}

export {
  ParentalStrainAutocomplete,
  formatParentalStrainOptionLabel,
  type ParentalStrainOption,
  type ParentalStrainAutocompleteProperties,
}
