import {
  type Dispatch,
  type SetStateAction,
  type ChangeEventHandler,
  type ReactNode,
  useState,
} from "react"
import { identity, pipe } from "fp-ts/function"
import {
  and,
  contramap as Pcontramap,
  not,
  type Predicate,
} from "fp-ts/Predicate"
import { trim as Strim } from "fp-ts/string"
import { match as Bmatch } from "fp-ts/boolean"
import {
  flatMap as TEflatMap,
  of as TEof,
  tapIO,
  match as TEmatch,
} from "fp-ts/TaskEither"
import { of as IOof } from "fp-ts/IO"
import { type Option, none, some, map as Omap } from "fp-ts/Option"
import { fromOptionNode, whenNode } from "@dictybase/fp-ts-loom/node"
import { when } from "@dictybase/fp-ts-loom/handler"
import { minStringLength } from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import {
  useAuthorizedUpdateStrain,
  UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import {
  buildStrainTextUpdateInput,
  getFieldValuePredicate,
  isInvalidFieldValue,
  STRAIN_DESCRIPTOR_ERROR_MESSAGE,
  type StrainTextEditableField,
} from "./EditingStrainText"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

type CreateEligibilityState = {
  trimmedText: string
  loading: boolean
}

const isFalse: Predicate<boolean> = not(identity)

const isNotLoading: Predicate<CreateEligibilityState> = pipe(
  isFalse,
  Pcontramap(({ loading }: CreateEligibilityState) => loading),
)

const buildCanSaveCreatePredicate = (
  field: StrainTextEditableField,
): Predicate<CreateEligibilityState> =>
  pipe(
    minStringLength(1),
    and(getFieldValuePredicate(field)),
    Pcontramap(({ trimmedText }: CreateEligibilityState) => trimmedText),
    and(isNotLoading),
  )

type CreatingStrainTextProperties = {
  /** Strain ID */
  id: string
  /** Strain field key to populate */
  field: StrainTextEditableField
  /** State setter to exit creating mode */
  setIsCreating: Dispatch<SetStateAction<boolean>>
}

/**
 * Inline text editor for populating an empty single-value strain field.
 *
 * @param properties - Strain ID, field key, and creating state setter.
 * @returns The rendered CreatingStrainText component.
 */
const CreatingStrainText = ({
  id,
  field,
  setIsCreating,
}: CreatingStrainTextProperties) => {
  const [text, setText] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Option<UpdateStrainError>>(none)
  const update = useAuthorizedUpdateStrain()

  const trimmedText = pipe(text, Strim)
  const hasValidationError = isInvalidFieldValue(field)(trimmedText)
  const canSave = buildCanSaveCreatePredicate(field)
  const isSaveDisabled = pipe(canSave, not)
  const createState: CreateEligibilityState = {
    trimmedText,
    loading,
  }

  const handleSave = pipe(
    () => {
      pipe(
        trimmedText,
        TEof,
        tapIO(() => IOof(setLoading(true))),
        TEflatMap((value) =>
          update(id, buildStrainTextUpdateInput(field, value)),
        ),
        TEmatch(
          (errorValue) => {
            setError(some(errorValue))
            setLoading(false)
          },
          () => {
            setText("")
            setLoading(false)
            setIsCreating(false)
          },
        ),
        runTask,
      )
    },
    when(() => canSave(createState)),
  )

  const handleChange: ChangeEventHandler<HTMLTextAreaElement> = ({
    currentTarget: { value },
  }) => {
    setText(value)
  }

  const handleCancel = () => {
    setIsCreating(false)
  }

  const handleCloseSnackbar = () => {
    setError(none)
  }

  const helperText = pipe(
    hasValidationError,
    Bmatch(
      () => "",
      () => STRAIN_DESCRIPTOR_ERROR_MESSAGE,
    ),
  )

  return (
    <>
      <Stack direction="column" spacing={1}>
        <TextField
          autoFocus
          multiline
          fullWidth
          maxRows={4}
          variant="outlined"
          value={text}
          error={hasValidationError}
          helperText={helperText}
          onChange={handleChange}
          InputProps={{ sx: { fontSize: ".8165rem" } }}
        />
        <Stack
          direction="row"
          spacing={1}
          justifyContent="flex-end"
          alignItems="center">
          {whenNode(loading)(() => (
            <CircularProgress size={20} sx={{ color: "primary.main" }} />
          ))}
          <Button
            variant="contained"
            color="primary"
            onClick={handleSave}
            disabled={isSaveDisabled(createState)}>
            Save
          </Button>
          <Button variant="contained" color="inherit" onClick={handleCancel}>
            Cancel
          </Button>
        </Stack>
      </Stack>
      {pipe(
        error,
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

export { CreatingStrainText, type CreatingStrainTextProperties }
