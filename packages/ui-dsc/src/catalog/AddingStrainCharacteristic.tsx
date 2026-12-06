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
import { isEmpty as SisEmpty, trim as Strim, Eq as SEq } from "fp-ts/string"
import { elem as Aelem, filter as Afilter } from "fp-ts/Array"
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
import { minStringLength } from "@dictybase/fp-ts-loom/predicate/ord"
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

type AddCharacteristicEligibilityState = {
  selection: string
  pending: boolean
}

const isFalse: Predicate<boolean> = not(identity)

const isNotPending: Predicate<AddCharacteristicEligibilityState> = pipe(
  isFalse,
  Pcontramap(({ pending }: AddCharacteristicEligibilityState) => pending),
)

const isAlreadyPresent =
  (existingCharacteristics: Array<string>): Predicate<string> =>
  (candidate: string) =>
    pipe(existingCharacteristics, Aelem(SEq)(candidate))

const buildCanAddPredicate = (
  existingCharacteristics: Array<string>,
): Predicate<AddCharacteristicEligibilityState> =>
  pipe(
    minStringLength(1),
    and(not(isAlreadyPresent(existingCharacteristics))),
    Pcontramap(({ selection }: AddCharacteristicEligibilityState) => selection),
    and(isNotPending),
  )

type AddingStrainCharacteristicProperties = {
  /** Strain ID */
  id: string
  /** Current characteristics on the strain */
  existingCharacteristics: Array<string>
  /** Cached Promise of strain characteristic options read via React 19 `use()` */
  optionsPromise: Promise<Array<string>>
  /** State setter to close the add control */
  setIsAdding: Dispatch<SetStateAction<boolean>>
}

/**
 * Inline Autocomplete selector for adding a Strain Characteristic from the
 * preloaded `dicty_strain_characteristics.json` options using React 19's
 * `use(promise)`, `useActionState`, and `useTransition`.
 *
 * @param properties - Strain ID, existing characteristics, options promise, and state setter.
 * @returns The rendered AddingStrainCharacteristic component.
 */
const AddingStrainCharacteristic = ({
  id,
  existingCharacteristics,
  optionsPromise,
  setIsAdding,
}: AddingStrainCharacteristicProperties) => {
  const allOptions = use(optionsPromise)
  const [selectedValue, setSelectedValue] = useState("")
  const [dismissedError, setDismissedError] = useState(false)
  const [, startTransition] = useTransition()
  const update = useAuthorizedUpdateStrain()

  const availableOptions = pipe(
    allOptions,
    Afilter(not(isAlreadyPresent(existingCharacteristics))),
  )

  const [actionError, submitAction, isPending] = useActionState(
    async (_previousError: Option<UpdateStrainError>, value: string) =>
      pipe(
        update(id, {
          characteristics: [...existingCharacteristics, value],
        }),
        TEmatch(
          (errorValue): Option<UpdateStrainError> => some(errorValue),
          (): Option<UpdateStrainError> => {
            setIsAdding(false)
            return none
          },
        ),
        runTask,
      ),
    none,
  )

  const trimmedSelection = pipe(selectedValue, Strim)
  const canAdd = buildCanAddPredicate(existingCharacteristics)
  const isAddDisabled = pipe(canAdd, not)
  const addState: AddCharacteristicEligibilityState = {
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

  const handleAdd = pipe(
    () => {
      setDismissedError(false)
      startTransition(() => {
        submitAction(trimmedSelection)
      })
    },
    when(() => canAdd(addState)),
  )

  const handleCancel = () => {
    setIsAdding(false)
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
      <Stack direction="column" spacing={1} sx={{ width: "100%" }}>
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
          options={availableOptions}
          onChange={handleAutocompleteChange}
          getOptionLabel={(option) => option}
          renderInput={(parameters) => (
            <TextField
              {...parameters}
              size="small"
              label="Strain Characteristic"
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
            onClick={handleAdd}
            disabled={isAddDisabled(addState)}>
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

export { AddingStrainCharacteristic, type AddingStrainCharacteristicProperties }
