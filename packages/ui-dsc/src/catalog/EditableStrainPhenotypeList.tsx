import { useEffect, useState } from "react"
import { Ord as sOrd } from "fp-ts/string"
import { pipe } from "fp-ts/function"
import { contramap, Ord } from "fp-ts/lib/Ord"
import { sort, mapWithIndex, match as Amatch } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import { type Option, none, some, match as Omatch } from "fp-ts/Option"
import { tapIO as TEtapIO, match as TEmatch } from "fp-ts/TaskEither"
import { of as IOof } from "fp-ts/IO"
import { fromMount } from "@dictybase/fp-ts-loom/effect"
import { runIO, runTask } from "@dictybase/fp-ts-loom/run"
import { Grid, Paper, Stack, Typography, Button, Dialog } from "@mui/material"
import ControlPointIcon from "@mui/icons-material/ControlPoint"
import { Phenotype } from "dicty-graphql-schema"
import { StrainPhenotypeListHeader } from "./StrainPhenotypeListHeader"
import { StrainPhenotypeListItem } from "./StrainPhenotypeListItem"
import { AddPhenotypeForm } from "./AddPhenotypeForm"
import { DeletePhenotypeDialog } from "./DeletePhenotypeDialog"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"
import {
  useAuthorizedDeleteStrainPhenotype,
  type DeleteStrainPhenotypeError,
} from "./useAuthorizedDeleteStrainPhenotype"
import {
  OntologyFile,
  getOntologyJsonUrl,
  preloadOntologyOptions,
} from "./useOntologyOptions"

type EditableStrainPhenotypeListProperties = {
  /** Strain ID */
  strainId: string
  /** List of phenotypes associated with the strain */
  phenotypes: Array<Phenotype>
}

const byPhenotype: Ord<Phenotype> = pipe(
  sOrd,
  contramap((phenotype) => phenotype.phenotype),
)

/**
 * EditableStrainPhenotypeList displays the list of phenotypes for a strain
 * in the editable view, or a prominent empty-state call-to-action to add a
 * phenotype when the strain currently has none. Each row includes a delete
 * action that opens a confirmation dialog before deleting the phenotype.
 *
 * @param properties - Strain ID and phenotypes array.
 * @returns The rendered EditableStrainPhenotypeList component.
 */
const EditableStrainPhenotypeList = ({
  strainId,
  phenotypes,
}: EditableStrainPhenotypeListProperties) => {
  const [isOpen, setIsOpen] = useState(false)
  const [phenotypeToDelete, setPhenotypeToDelete] =
    useState<Option<Phenotype>>(none)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] =
    useState<Option<DeleteStrainPhenotypeError>>(none)
  const deletePhenotype = useAuthorizedDeleteStrainPhenotype()

  useEffect(
    () =>
      pipe(
        fromMount(() => {
          preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.PHENOTYPES))
          preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.ENVIRONMENT))
          preloadOntologyOptions(getOntologyJsonUrl(OntologyFile.ASSAY))
        }),
        runIO,
      ),
    [],
  )

  const handleClick = () => {
    setIsOpen(true)
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  const handleRequestDelete = (phenotype: Phenotype) => {
    setDeleteError(none)
    setPhenotypeToDelete(some(phenotype))
  }

  const handleCancelDelete = () => {
    pipe(
      deleteLoading,
      Bmatch(
        () => {
          setPhenotypeToDelete(none)
        },
        () => {},
      ),
    )
  }

  const handleConfirmDelete = (selectedPhenotype: Phenotype) => {
    pipe(
      deletePhenotype(strainId, selectedPhenotype),
      TEtapIO(() =>
        IOof(() => {
          setDeleteLoading(true)
          setDeleteError(none)
        }),
      ),
      TEmatch(
        (errorValue) => {
          setDeleteError(some(errorValue))
          setDeleteLoading(false)
        },
        () => {
          setDeleteLoading(false)
          setPhenotypeToDelete(none)
        },
      ),
      runTask,
    )
  }

  const handleCloseError = () => {
    setDeleteError(none)
  }

  return (
    <Paper sx={{ width: "100%" }}>
      {pipe(
        phenotypes,
        Amatch(
          () => (
            <Stack
              direction="column"
              alignItems="center"
              justifyContent="center"
              spacing={2}
              sx={{ py: 6, px: 3 }}>
              <Typography variant="h3" color="textSecondary">
                No phenotypes have been added to this strain yet.
              </Typography>
              <Button
                color="primary"
                variant="contained"
                size="large"
                startIcon={<ControlPointIcon />}
                onClick={handleClick}>
                Add Phenotype
              </Button>
            </Stack>
          ),
          (nonEmptyPhenotypes) => (
            <>
              <StrainPhenotypeListHeader />
              {pipe(
                nonEmptyPhenotypes,
                sort(byPhenotype),
                mapWithIndex((index, phenotype) => (
                  <StrainPhenotypeListItem
                    key={`${phenotype.phenotype}-${index}`}
                    data={phenotype}
                    onDelete={handleRequestDelete}
                  />
                )),
              )}
              <Grid container sx={{ padding: "0.25rem" }}>
                <Grid item>
                  <Button
                    color="primary"
                    variant="contained"
                    startIcon={<ControlPointIcon />}
                    onClick={handleClick}>
                    Add Phenotype
                  </Button>
                </Grid>
              </Grid>
            </>
          ),
        ),
      )}
      <Dialog open={isOpen} onClose={handleClose}>
        <AddPhenotypeForm setOpen={setIsOpen} strainId={strainId} />
      </Dialog>
      {pipe(
        phenotypeToDelete,
        Omatch(
          () => <></>,
          (selectedPhenotype) => (
            <DeletePhenotypeDialog
              open
              phenotype={selectedPhenotype}
              loading={deleteLoading}
              onConfirm={() => handleConfirmDelete(selectedPhenotype)}
              onClose={handleCancelDelete}
            />
          ),
        ),
      )}
      {pipe(
        deleteError,
        Omatch(
          () => <></>,
          ({ message }) => (
            <StrainEditErrorAlert
              open
              message={message}
              handleClose={handleCloseError}
            />
          ),
        ),
      )}
    </Paper>
  )
}

export {
  EditableStrainPhenotypeList,
  type EditableStrainPhenotypeListProperties,
}
