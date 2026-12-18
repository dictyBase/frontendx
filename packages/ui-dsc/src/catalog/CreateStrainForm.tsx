import { useState, type ChangeEvent, type FormEvent } from "react"
import { identity, pipe } from "fp-ts/function"
import {
  and,
  contramap as Pcontramap,
  not,
  or,
  type Predicate,
} from "fp-ts/Predicate"
import { isEmpty as SisEmpty, trim as Strim } from "fp-ts/string"
import {
  type Option,
  fromPredicate as OfromPredicate,
  map as Omap,
  none,
  some,
} from "fp-ts/Option"
import { match as Bmatch } from "fp-ts/boolean"
import { tapIO as TEtapIO, match as TEmatch } from "fp-ts/TaskEither"
import { of as IOof } from "fp-ts/IO"
import { match as MOmatch, matchConst } from "@dictybase/fp-ts-loom/matchopt"
import { fromOptionNode } from "@dictybase/fp-ts-loom/node"
import { minStringLength } from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"
import { match, P } from "ts-pattern"
import { useNavigate } from "react-router-dom"
import Button from "@mui/material/Button"
import Checkbox from "@mui/material/Checkbox"
import CircularProgress from "@mui/material/CircularProgress"
import Container from "@mui/material/Container"
import FormControlLabel from "@mui/material/FormControlLabel"
import Grid from "@mui/material/Grid"
import Paper from "@mui/material/Paper"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { isValidStrainDescriptor } from "../utils/isValidStrainDescriptor"
import { isValidGenotype } from "../utils/isValidGenotype"
import {
  useAuthorizedCreateStrain,
  StrainCreateErrorType,
  type CreateStrainError,
  type AuthorizedCreateStrainInput,
} from "./useAuthorizedCreateStrain"
import { ParentalStrainAutocomplete } from "./ParentalStrainAutocomplete"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

const DEFAULT_SPECIES = "Dictyostelium discoideum"
const DESCRIPTOR_ERROR_MESSAGE =
  "Invalid strain descriptor nomenclature (see dictyBase Nomenclature Guidelines)"
const GENOTYPE_ERROR_MESSAGE =
  "Invalid genotype nomenclature (see dictyBase Nomenclature Guidelines)"

type CreateStrainFormValues = {
  label: string
  systematicName: string
  species: string
  summary: string
  depositor: string
  plasmid: string
  parent: string
  genotype: string
  inStock: boolean
}

type SubmitEligibilityState = {
  loading: boolean
  label: string
  systematicName: string
  species: string
  genotype: string
}

const isNonEmpty: Predicate<string> = minStringLength(1)
const isEmptyOrValidGenotype: Predicate<string> = pipe(
  SisEmpty,
  or(isValidGenotype),
)

const isInvalidNonEmptyDescriptor: Predicate<string> = pipe(
  isNonEmpty,
  and(not(isValidStrainDescriptor)),
)

const isInvalidNonEmptyGenotype: Predicate<string> = pipe(
  isNonEmpty,
  and(not(isValidGenotype)),
)

const getDescriptorHelperText = MOmatch<string, string>("", [
  matchConst(isInvalidNonEmptyDescriptor, DESCRIPTOR_ERROR_MESSAGE),
])

const getGenotypeHelperText = MOmatch<string, string>("", [
  matchConst(isInvalidNonEmptyGenotype, GENOTYPE_ERROR_MESSAGE),
])

const isNotLoading: Predicate<SubmitEligibilityState> = pipe(
  identity<boolean>,
  not,
  Pcontramap(({ loading }: SubmitEligibilityState) => loading),
)

const hasValidLabel: Predicate<SubmitEligibilityState> = pipe(
  isValidStrainDescriptor,
  Pcontramap(({ label }: SubmitEligibilityState) => label),
)

const hasValidSystematicName: Predicate<SubmitEligibilityState> = pipe(
  isNonEmpty,
  Pcontramap(({ systematicName }: SubmitEligibilityState) => systematicName),
)

const hasValidSpecies: Predicate<SubmitEligibilityState> = pipe(
  isNonEmpty,
  Pcontramap(({ species }: SubmitEligibilityState) => species),
)

const hasValidGenotypeField: Predicate<SubmitEligibilityState> = pipe(
  isEmptyOrValidGenotype,
  Pcontramap(({ genotype }: SubmitEligibilityState) => genotype),
)

const canSubmitForm: Predicate<SubmitEligibilityState> = pipe(
  isNotLoading,
  and(hasValidLabel),
  and(hasValidSystematicName),
  and(hasValidSpecies),
  and(hasValidGenotypeField),
)

const toOptionalString = (value: string): string | undefined =>
  pipe(
    value,
    Strim,
    OfromPredicate(isNonEmpty),
    Omap(identity),
    (optionValue) =>
      match(optionValue)
        .with({ _tag: "Some", value: P.select() }, identity)
        .with({ _tag: "None" }, () => undefined)
        .exhaustive(),
  )

const toOptionalArray = (value: string): Array<string> | undefined =>
  pipe(
    value,
    Strim,
    OfromPredicate(isNonEmpty),
    Omap((nonEmpty) => [nonEmpty]),
    (optionValue) =>
      match(optionValue)
        .with({ _tag: "Some", value: P.select() }, identity)
        .with({ _tag: "None" }, () => undefined)
        .exhaustive(),
  )

const buildCreateStrainInput = (
  values: CreateStrainFormValues,
): AuthorizedCreateStrainInput => ({
  label: Strim(values.label),
  systematic_name: Strim(values.systematicName),
  species: Strim(values.species),
  in_stock: values.inStock,
  summary: toOptionalString(values.summary),
  depositor: toOptionalString(values.depositor),
  plasmid: toOptionalString(values.plasmid),
  parent: toOptionalString(values.parent),
  genotypes: toOptionalArray(values.genotype),
})

/**
 * Form component for creating a new strain record via `useAuthorizedCreateStrain`.
 * Redirects to `/strains/:id` upon successful creation.
 *
 * @returns The rendered CreateStrainForm component.
 */
const CreateStrainForm = () => {
  const navigate = useNavigate()
  const createStrain = useAuthorizedCreateStrain()

  const [values, setValues] = useState<CreateStrainFormValues>({
    label: "",
    systematicName: "",
    species: DEFAULT_SPECIES,
    summary: "",
    depositor: "",
    plasmid: "",
    parent: "",
    genotype: "",
    inStock: true,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Option<CreateStrainError>>(none)

  const trimmedLabel = Strim(values.label)
  const trimmedSystematicName = Strim(values.systematicName)
  const trimmedSpecies = Strim(values.species)
  const trimmedGenotype = Strim(values.genotype)

  const isDescriptorInvalid = isInvalidNonEmptyDescriptor(trimmedLabel)
  const descriptorHelperText = getDescriptorHelperText(trimmedLabel)
  const isGenotypeInvalid = isInvalidNonEmptyGenotype(trimmedGenotype)
  const genotypeHelperText = getGenotypeHelperText(trimmedGenotype)

  const submitState: SubmitEligibilityState = {
    loading,
    label: trimmedLabel,
    systematicName: trimmedSystematicName,
    species: trimmedSpecies,
    genotype: trimmedGenotype,
  }
  const isSubmitDisabled = pipe(submitState, not(canSubmitForm))

  const handleFieldChange =
    (field: keyof Omit<CreateStrainFormValues, "inStock">) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      setValues((previous) => ({
        ...previous,
        [field]: event.target.value,
      }))
      setError(none)
    }

  const handleParentChange = (parentId: string) => {
    setValues((previous) => ({
      ...previous,
      parent: parentId,
    }))
    setError(none)
  }

  const handleInStockChange = (event: ChangeEvent<HTMLInputElement>) => {
    setValues((previous) => ({
      ...previous,
      inStock: event.target.checked,
    }))
  }

  const handleCloseError = () => {
    setError(none)
  }

  const handleCancel = () => {
    navigate("/strains")
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitDisabled) return

    pipe(
      createStrain(buildCreateStrainInput(values)),
      TEtapIO(() =>
        IOof(() => {
          setLoading(true)
          setError(none)
        }),
      ),
      TEmatch(
        (createError) => {
          setError(some(createError))
          setLoading(false)
        },
        (result) => {
          setLoading(false)
          match(result)
            .with(
              { data: { createStrain: { id: P.select(P.string) } } },
              (createdId) => {
                navigate(`/strains/${createdId}`)
              },
            )
            .otherwise(() => {
              setError(
                some({
                  errorType: StrainCreateErrorType.CREATE,
                  message: "Could not create strain",
                }),
              )
            })
        },
      ),
      runTask,
    )
  }

  const startIcon = pipe(
    loading,
    Bmatch(
      () => <></>,
      () => <CircularProgress size={18} color="inherit" />,
    ),
  )

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Paper sx={{ p: 4 }}>
        <form onSubmit={handleSubmit} noValidate>
          <Stack spacing={3}>
            <Typography variant="h2">Create Strain</Typography>
            <Grid container spacing={2} sx={{ pr: 4 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  label="Strain Descriptor"
                  name="label"
                  value={values.label}
                  onChange={handleFieldChange("label")}
                  error={isDescriptorInvalid}
                  helperText={descriptorHelperText}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  label="Systematic Name"
                  name="systematicName"
                  value={values.systematicName}
                  onChange={handleFieldChange("systematicName")}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  label="Species"
                  name="species"
                  value={values.species}
                  onChange={handleFieldChange("species")}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Depositor"
                  name="depositor"
                  value={values.depositor}
                  onChange={handleFieldChange("depositor")}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Plasmid"
                  name="plasmid"
                  value={values.plasmid}
                  onChange={handleFieldChange("plasmid")}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <ParentalStrainAutocomplete
                  value={values.parent}
                  onChange={handleParentChange}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Genotype"
                  name="genotype"
                  value={values.genotype}
                  onChange={handleFieldChange("genotype")}
                  error={isGenotypeInvalid}
                  helperText={genotypeHelperText}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  minRows={3}
                  label="Strain Summary"
                  name="summary"
                  value={values.summary}
                  onChange={handleFieldChange("summary")}
                  disabled={loading}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Checkbox
                      color="secondary"
                      checked={values.inStock}
                      onChange={handleInStockChange}
                      disabled={loading}
                    />
                  }
                  label="In Stock"
                />
              </Grid>
            </Grid>
            <Stack direction="row" spacing={2} justifyContent="flex-end">
              <Button
                variant="outlined"
                onClick={handleCancel}
                disabled={loading}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                startIcon={startIcon}
                disabled={isSubmitDisabled}>
                Create
              </Button>
            </Stack>
          </Stack>
        </form>
      </Paper>
      {pipe(
        error,
        Omap(({ message }) => (
          <StrainEditErrorAlert
            open
            message={message}
            handleClose={handleCloseError}
          />
        )),
        fromOptionNode,
      )}
    </Container>
  )
}

export { CreateStrainForm }
