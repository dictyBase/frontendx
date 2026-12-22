import { pipe } from "fp-ts/function"
import { match as Bmatch } from "fp-ts/boolean"
import { fromNullable as OfromNullable, match as Omatch } from "fp-ts/Option"
import { not } from "fp-ts/Predicate"
import { isEmpty as SisEmpty } from "fp-ts/string"
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material"
import type { Phenotype } from "dicty-graphql-schema"
import { PublicationDisplay } from "./PublicationDisplay"

type DeletePhenotypeDialogProperties = {
  /** Whether the confirmation dialog is open */
  open: boolean
  /** Phenotype selected for deletion */
  phenotype: Phenotype
  /** Whether the delete request is currently in flight */
  loading: boolean
  /** Handler invoked when confirming deletion */
  onConfirm: () => void
  /** Handler invoked when canceling or closing the dialog */
  onClose: () => void
}

/**
 * Confirmation dialog displaying phenotype details before permanently deleting
 * the phenotype annotation from a strain.
 *
 * @param properties - Open state, target phenotype, loading indicator, and confirm/close callbacks.
 * @returns The rendered DeletePhenotypeDialog component.
 */
const DeletePhenotypeDialog = ({
  open,
  phenotype,
  loading,
  onConfirm,
  onClose,
}: DeletePhenotypeDialogProperties) => {
  const loadingIndicator = pipe(
    loading,
    Bmatch(
      () => <></>,
      () => <CircularProgress size={20} color="inherit" />,
    ),
  )

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Delete Phenotype</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <DialogContentText>
            Are you sure you want to delete this phenotype?
          </DialogContentText>
          <Box
            sx={{
              p: 2,
              borderRadius: 1,
              backgroundColor: "#F4F6F8",
              border: "1px solid rgba(224, 224, 224, 1)",
            }}>
            <Stack spacing={0.5}>
              <Typography variant="subtitle2">{phenotype.phenotype}</Typography>
              {pipe(
                phenotype.note,
                OfromNullable,
                Omatch(
                  () => <></>,
                  (note) =>
                    pipe(
                      note,
                      not(SisEmpty),
                      Bmatch(
                        () => <></>,
                        () => (
                          <Typography variant="body2">
                            <strong>Notes: </strong>
                            {note}
                          </Typography>
                        ),
                      ),
                    ),
                ),
              )}
              {pipe(
                phenotype.assay,
                OfromNullable,
                Omatch(
                  () => <></>,
                  (assay) =>
                    pipe(
                      assay,
                      not(SisEmpty),
                      Bmatch(
                        () => <></>,
                        () => (
                          <Typography variant="body2">
                            <strong>Assay: </strong>
                            {assay}
                          </Typography>
                        ),
                      ),
                    ),
                ),
              )}
              {pipe(
                phenotype.environment,
                OfromNullable,
                Omatch(
                  () => <></>,
                  (environment) =>
                    pipe(
                      environment,
                      not(SisEmpty),
                      Bmatch(
                        () => <></>,
                        () => (
                          <Typography variant="body2">
                            <strong>Environment: </strong>
                            {environment}
                          </Typography>
                        ),
                      ),
                    ),
                ),
              )}
              {pipe(
                phenotype.publication,
                OfromNullable,
                Omatch(
                  () => <></>,
                  (publication) => (
                    <Typography component="div" variant="body2">
                      <PublicationDisplay publication={publication} />
                    </Typography>
                  ),
                ),
              )}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button
          variant="outlined"
          color="secondary"
          disabled={loading}
          onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          disabled={loading}
          startIcon={loadingIndicator}
          onClick={onConfirm}>
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export { DeletePhenotypeDialog, type DeletePhenotypeDialogProperties }
