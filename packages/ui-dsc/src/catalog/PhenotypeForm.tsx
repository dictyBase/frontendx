import { type Dispatch, type SetStateAction, useEffect, useState } from "react"
import {
  Container,
  Grid,
  Button,
  Typography,
  CircularProgress,
  Stack,
} from "@mui/material"
import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import {
  type Option,
  none,
  some,
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  isSome,
  map as Omap,
  match as Omatch,
} from "fp-ts/Option"
import { match as TEmatch } from "fp-ts/TaskEither"
import { FormProvider, type SubmitHandler } from "react-hook-form"
import {
  type Phenotype,
  type UpdateStrainPhenotypeTargetInput,
} from "dicty-graphql-schema"
import { PhenotypeFormContent } from "./PhenotypeFormContent"
import {
  usePhenotypeValidation,
  type PhenotypeFormValues,
} from "./usePhenotypeValidation"
import {
  useAuthorizedAddStrainPhenotype,
  useAuthorizedUpdateStrainPhenotype,
  type AuthorizedAddStrainPhenotypeInput,
  type PhenotypeMutationError,
} from "./useAuthorizedPhenotypeMutations"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

const phenotypeToFormValues = (
  phenotype: Phenotype,
): Partial<PhenotypeFormValues> => ({
  phenotype: phenotype.phenotype,
  environment: pipe(
    phenotype.environment,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
  assay: pipe(
    phenotype.assay,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
  publication: pipe(
    phenotype.publication?.id,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
  note: pipe(
    phenotype.note,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
})

const phenotypeToTargetInput = (
  phenotype: Phenotype,
): UpdateStrainPhenotypeTargetInput => ({
  phenotype: phenotype.phenotype,
  environment: pipe(
    phenotype.environment,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
  assay: pipe(
    phenotype.assay,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
  publication: pipe(
    phenotype.publication?.id,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
  notes: pipe(
    phenotype.note,
    OfromNullable,
    OgetOrElse(() => ""),
  ),
})

/**
 * Maps validated phenotype form values into the GraphQL input shape shared by
 * add and update phenotype mutations (`created_by` is injected by the
 * authorized add mutation hook).
 *
 * @param data - Validated form values from `PhenotypeForm`.
 * @returns Input payload for phenotype mutations.
 */
const formValuesToMutationInput = (
  data: PhenotypeFormValues,
): AuthorizedAddStrainPhenotypeInput => ({
  phenotype: data.phenotype,
  environment: data.environment,
  assay: data.assay,
  publication: data.publication,
  notes: data.note,
})

type PhenotypeFormProperties = {
  /** Strain ID */
  strainId: string
  /** State setter to close the dialog */
  setOpen: Dispatch<SetStateAction<boolean>>
  /** Existing phenotype record when editing; omitted when adding a new phenotype */
  initialPhenotype?: Phenotype
}

/**
 * Dialog form for adding a new phenotype to a strain or editing an existing
 * strain phenotype record.
 *
 * @param properties - Strain ID, dialog open setter, and optional initial phenotype for edit mode.
 * @returns The rendered PhenotypeForm component.
 */
const PhenotypeForm = ({
  strainId,
  setOpen,
  initialPhenotype,
}: PhenotypeFormProperties) => {
  const initialPhenotypeOption = OfromNullable(initialPhenotype)
  const isEditMode = isSome(initialPhenotypeOption)
  const initialFormValues = pipe(
    initialPhenotypeOption,
    Omap(phenotypeToFormValues),
    OgetOrElse((): Partial<PhenotypeFormValues> | undefined => undefined),
  )

  const { methods } = usePhenotypeValidation(initialFormValues)
  const addPhenotype = useAuthorizedAddStrainPhenotype()
  const updatePhenotype = useAuthorizedUpdateStrainPhenotype()
  const [mutationError, setMutationError] =
    useState<Option<PhenotypeMutationError>>(none)

  const {
    trigger,
    handleSubmit,
    formState: { isValid, isSubmitting },
  } = methods
  useEffect(() => {
    if (isEditMode) {
      trigger()
    }
  }, [isEditMode, trigger])

  const disableSubmit = !isValid || isSubmitting

  const heading = pipe(
    isEditMode,
    Bmatch(
      () => "Add Phenotype",
      () => "Edit Phenotype",
    ),
  )

  const submitLabel = pipe(
    isEditMode,
    Bmatch(
      () => "Add",
      () => "Save",
    ),
  )

  const buttonStartIcon = pipe(
    isSubmitting,
    Bmatch(
      () => <></>,
      () => <CircularProgress size={20} color="secondary" />,
    ),
  )

  const handleCancel = () => {
    setOpen(false)
  }

  const handleCloseError = () => {
    setMutationError(none)
  }

  const onSubmit: SubmitHandler<PhenotypeFormValues> = async (data) => {
    setMutationError(none)
    const input = formValuesToMutationInput(data)
    const mutationTask = pipe(
      initialPhenotypeOption,
      Omatch(
        () => addPhenotype(strainId, input),
        (existingPhenotype) =>
          updatePhenotype(
            strainId,
            phenotypeToTargetInput(existingPhenotype),
            input,
          ),
      ),
    )

    await pipe(
      mutationTask,
      TEmatch(
        (errorValue) => {
          setMutationError(some(errorValue))
        },
        () => {
          setOpen(false)
        },
      ),
    )()
  }

  const errorMessage = pipe(
    mutationError,
    Omap(({ message }) => message),
    OgetOrElse(() => ""),
  )

  return (
    <FormProvider {...methods}>
      <Container sx={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        <Grid container direction="column" spacing={1}>
          <Grid item>
            <Typography variant="h3">{heading}</Typography>
          </Grid>
          <Grid item>
            <PhenotypeFormContent />
          </Grid>
          <Grid item>
            <Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button
                variant="outlined"
                color="secondary"
                disabled={isSubmitting}
                onClick={handleCancel}>
                Cancel
              </Button>
              <Button
                startIcon={buttonStartIcon}
                variant="contained"
                color="primary"
                disabled={disableSubmit}
                onClick={handleSubmit(onSubmit)}>
                {submitLabel}
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Container>
      <StrainEditErrorAlert
        open={isSome(mutationError)}
        message={errorMessage}
        handleClose={handleCloseError}
      />
    </FormProvider>
  )
}

export { PhenotypeForm, type PhenotypeFormProperties }
