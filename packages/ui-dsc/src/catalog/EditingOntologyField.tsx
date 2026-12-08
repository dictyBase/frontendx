import {
  use,
  useActionState,
  useTransition,
  useState,
  type Dispatch,
  type SetStateAction,
  type SyntheticEvent,
  type ReactNode,
} from "react"
import { identity, pipe } from "fp-ts/function"
import {
  and,
  contramap as Pcontramap,
  not,
  type Predicate,
} from "fp-ts/Predicate"
import { isEmpty as SisEmpty, trim as Strim } from "fp-ts/string"
import { match as Bmatch } from "fp-ts/boolean"
import { match as TEmatch } from "fp-ts/TaskEither"
import {
  type Option,
  none,
  some,
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  map as Omap,
  orElse as OorElse,
} from "fp-ts/Option"
import { fromOptionNode, whenNode } from "@dictybase/fp-ts-loom/node"
import { when } from "@dictybase/fp-ts-loom/handler"
import {
  minStringLength,
  notEqualString,
} from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"
import Stack from "@mui/material/Stack"
import Autocomplete from "@mui/material/Autocomplete"
import TextField from "@mui/material/TextField"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import {
  useAuthorizedUpdateStrain,
  type UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

type StrainOntologyScalarField = "genetic_modification" | "mutagenesis_method"

type SaveEligibilityState = {
  selection: string
  pending: boolean
}

const isFalse: Predicate<boolean> = not(identity)

const isNotPending: Predicate<SaveEligibilityState> = pipe(
  isFalse,
  Pcontramap(({ pending }: SaveEligibilityState) => pending),
)

const buildCanSavePredicate = (
  initialValue: string,
): Predicate<SaveEligibilityState> =>
  pipe(
    minStringLength(1),
    and(notEqualString(initialValue)),
    Pcontramap(({ selection }: SaveEligibilityState) => selection),
    and(isNotPending),
  )

type EditingOntologyFieldProperties = {
  /** Strain ID */
  id: string
  /** Strain scalar ontology field to update */
  field: StrainOntologyScalarField
  /** Display label for the Autocomplete input */
  label: string
  /** Initial field value */
  initialValue: string
  /** Cached Promise of ontology options read via React 19 `use()` */
  optionsPromise: Promise<Array<string>>
  /** State setter to exit editing/creating mode */
  setIsEditing: Dispatch<SetStateAction<boolean>>
}

/**
 * Generalized inline Autocomplete selector for a single-value ontology strain field
 * (`genetic_modification` or `mutagenesis_method`) that reads preloaded options
 * with React 19's `use(promise)` and manages save actions with `useActionState`.
 *
 * @param properties - Strain ID, field key, input label, initial value, options promise, and state setter.
 * @returns The rendered EditingOntologyField component.
 */
const EditingOntologyField = ({
  id,
  field,
  label,
  initialValue,
  optionsPromise,
  setIsEditing,
}: EditingOntologyFieldProperties) => {
  const options = use(optionsPromise)
  const [selectedValue, setSelectedValue] = useState(initialValue)
  const [dismissedError, setDismissedError] = useState(false)
  const [, startTransition] = useTransition()
  const update = useAuthorizedUpdateStrain()

  const [actionError, submitAction, isPending] = useActionState(
    async (_previousError: Option<UpdateStrainError>, value: string) =>
      pipe(
        update(id, { [field]: value }),
        TEmatch(
          (errorValue): Option<UpdateStrainError> => some(errorValue),
          (): Option<UpdateStrainError> => {
            setIsEditing(false)
            return none
          },
        ),
        runTask,
      ),
    none,
  )

  const trimmedSelection = pipe(selectedValue, Strim)
  const canSave = buildCanSavePredicate(initialValue)
  const isSaveDisabled = pipe(canSave, not)
  const saveState: SaveEligibilityState = {
    selection: trimmedSelection,
    pending: isPending,
  }

  const handleAutocompleteChange = (
    _: SyntheticEvent,
    newValue: string | null,
  ) => {
    setDismissedError(false)
    setSelectedValue(
      pipe(
        newValue,
        OfromNullable,
        OgetOrElse(() => ""),
      ),
    )
  }

  const handleSave = pipe(
    () => {
      setDismissedError(false)
      startTransition(() => {
        submitAction(trimmedSelection)
      })
    },
    when(() => canSave(saveState)),
  )

  const handleCancel = () => {
    setIsEditing(false)
  }

  const handleCloseSnackbar = () => {
    setDismissedError(true)
  }

  const visibleError = pipe(
    dismissedError,
    Bmatch(
      () => actionError,
      () => none,
    ),
    OorElse((): Option<UpdateStrainError> => none),
  )

  return (
    <>
      <Stack direction="column" spacing={1}>
        <Autocomplete
          value={pipe(
            trimmedSelection,
            SisEmpty,
            Bmatch<string | null>(
              () => trimmedSelection,
              // eslint-disable-next-line unicorn/no-null
              () => null,
            ),
          )}
          options={options}
          onChange={handleAutocompleteChange}
          getOptionLabel={(option) => option}
          renderInput={(parameters) => (
            <TextField
              {...parameters}
              size="small"
              label={label}
              variant="outlined"
            />
          )}
        />
        <Stack
          direction="row"
          spacing={1}
          justifyContent="flex-end"
          alignItems="center">
          {whenNode(isPending)(() => (
            <CircularProgress size={20} sx={{ color: "secondary.dark" }} />
          ))}
          <Button
            variant="contained"
            color="primary"
            onClick={handleSave}
            disabled={isSaveDisabled(saveState)}>
            Save
          </Button>
          <Button variant="contained" color="inherit" onClick={handleCancel}>
            Cancel
          </Button>
        </Stack>
      </Stack>
      {pipe(
        visibleError,
        Omap(
          ({ message }): ReactNode => (
            <StrainEditErrorAlert
              open
              message={message}
              handleClose={handleCloseSnackbar}
            />
          ),
        ),
        fromOptionNode,
      )}
    </>
  )
}

export {
  EditingOntologyField,
  type EditingOntologyFieldProperties,
  type StrainOntologyScalarField,
}
