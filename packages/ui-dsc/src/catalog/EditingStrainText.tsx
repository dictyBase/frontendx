import {
  type Dispatch,
  type SetStateAction,
  type ChangeEventHandler,
  type ReactNode,
  useState,
} from "react"
import { constTrue, identity, pipe } from "fp-ts/function"
import {
  and,
  contramap as Pcontramap,
  not,
  type Predicate,
} from "fp-ts/Predicate"
import { isEmpty as SisEmpty, trim as Strim } from "fp-ts/string"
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
import {
  minStringLength,
  notEqualString,
} from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"
import { match } from "ts-pattern"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import { UpdateStrainInput } from "dicty-graphql-schema"
import {
  useAuthorizedUpdateStrain,
  UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"
import { isValidStrainDescriptor } from "../utils/isValidStrainDescriptor"
import { isValidGenotype } from "../utils/isValidGenotype"

const STRAIN_DESCRIPTOR_ERROR_MESSAGE = "Invalid strain descriptor format"
const GENOTYPE_ERROR_MESSAGE = "Invalid genotype format"

type StrainTextEditableField =
  | "label"
  | "summary"
  | "systematic_name"
  | "genetic_modification"
  | "mutagenesis_method"
  | "parent"
  | "plasmid"
  | "genotypes"
  | "species"

type SaveEligibilityState = {
  rawText: string
  trimmedText: string
  loading: boolean
}

const isFalse: Predicate<boolean> = not(identity)

const isNotLoading: Predicate<SaveEligibilityState> = pipe(
  isFalse,
  Pcontramap(({ loading }: SaveEligibilityState) => loading),
)

/**
 * Returns the validation predicate for a given strain text field.
 * Uses `isValidStrainDescriptor` when `field === "label"` and `isValidGenotype`
 * when `field === "genotypes"`.
 *
 * @param field - The strain field being edited.
 * @returns A `Predicate<string>` that validates the trimmed field value.
 */
const getFieldValuePredicate = (
  field: StrainTextEditableField,
): Predicate<string> =>
  match(field)
    .with("label", () => isValidStrainDescriptor)
    .with("genotypes", () => isValidGenotype)
    .otherwise(() => constTrue)

/**
 * Returns the validation error message for a given strain text field.
 *
 * @param field - The strain field being edited.
 * @returns The validation error message string.
 */
const getFieldErrorMessage = (field: StrainTextEditableField): string =>
  match(field)
    .with("label", () => STRAIN_DESCRIPTOR_ERROR_MESSAGE)
    .with("genotypes", () => GENOTYPE_ERROR_MESSAGE)
    .otherwise(() => "")

/**
 * Builds a predicate that reports whether a non-empty trimmed input violates
 * the field's format constraints.
 *
 * @param field - The strain field being edited.
 * @returns A `Predicate<string>` that is `true` when the input is invalid.
 */
const isInvalidFieldValue = (
  field: StrainTextEditableField,
): Predicate<string> =>
  pipe(minStringLength(1), and(not(getFieldValuePredicate(field))))

const buildCanSaveEditPredicate = (
  field: StrainTextEditableField,
  initialText: string,
): Predicate<SaveEligibilityState> => {
  const isChangedRawText = pipe(
    notEqualString(initialText),
    Pcontramap(({ rawText }: SaveEligibilityState) => rawText),
  )
  const hasValidTrimmedValue = pipe(
    getFieldValuePredicate(field),
    Pcontramap(({ trimmedText }: SaveEligibilityState) => trimmedText),
  )
  return pipe(isChangedRawText, and(hasValidTrimmedValue), and(isNotLoading))
}

/**
 * Builds the `UpdateStrainInput` payload for a single-value strain field.
 *
 * @param field - The strain field being updated.
 * @param value - The trimmed string value.
 * @returns The partial `UpdateStrainInput` object (excluding `updated_by`).
 */
const buildStrainTextUpdateInput = (
  field: StrainTextEditableField,
  value: string,
): Omit<UpdateStrainInput, "updated_by"> =>
  match(field)
    .with("genotypes", () =>
      pipe(
        value,
        SisEmpty,
        Bmatch(
          () => ({ genotypes: [value] }),
          () => ({ genotypes: [] }),
        ),
      ),
    )
    .otherwise((scalarField) => ({ [scalarField]: value }))

type EditingStrainTextProperties = {
  /** Strain ID */
  id: string
  /** Strain field key to update */
  field: StrainTextEditableField
  /** Initial text value loaded into the input */
  initialText: string
  /** State setter to exit editing mode */
  setIsEditing: Dispatch<SetStateAction<boolean>>
}

/**
 * Inline text editor for a single-value strain field with Save, Cancel, loading,
 * error, and strain descriptor validation states.
 *
 * @param properties - Strain ID, field key, initial text, and edit state setter.
 * @returns The rendered EditingStrainText component.
 */
const EditingStrainText = ({
  id,
  field,
  initialText,
  setIsEditing,
}: EditingStrainTextProperties) => {
  const [text, setText] = useState(initialText)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Option<UpdateStrainError>>(none)
  const update = useAuthorizedUpdateStrain()

  const trimmedText = pipe(text, Strim)
  const hasValidationError = isInvalidFieldValue(field)(trimmedText)
  const canSave = buildCanSaveEditPredicate(field, initialText)
  const isSaveDisabled = pipe(canSave, not)
  const saveState: SaveEligibilityState = {
    rawText: text,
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
            setLoading(false)
            setIsEditing(false)
          },
        ),
        runTask,
      )
    },
    when(() => canSave(saveState)),
  )

  const handleChange: ChangeEventHandler<HTMLTextAreaElement> = ({
    currentTarget: { value },
  }) => {
    setText(value)
  }

  const handleCancel = () => {
    setIsEditing(false)
  }

  const handleCloseSnackbar = () => {
    setError(none)
  }

  const helperText = pipe(
    hasValidationError,
    Bmatch(
      () => "",
      () => getFieldErrorMessage(field),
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
            disabled={isSaveDisabled(saveState)}>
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

export {
  EditingStrainText,
  buildStrainTextUpdateInput,
  getFieldValuePredicate,
  getFieldErrorMessage,
  isInvalidFieldValue,
  STRAIN_DESCRIPTOR_ERROR_MESSAGE,
  GENOTYPE_ERROR_MESSAGE,
  type EditingStrainTextProperties,
  type StrainTextEditableField,
}
