import { Dispatch, SetStateAction, useState } from "react"
import { pipe } from "fp-ts/function"
import { isEmpty as SisEmpty, trim, Eq as SEq } from "fp-ts/string"
import {
  elem as Aelem,
  map as Amap,
  filter as Afilter,
  match as Amatch,
} from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import {
  flatMap as TEflatMap,
  left as TEleft,
  of as TEof,
  tapIO,
  match as TEmatch,
} from "fp-ts/TaskEither"
import { of as IOof } from "fp-ts/IO"
import { Option, none, some, match as Omatch } from "fp-ts/Option"
import { useForm, FormProvider } from "react-hook-form"
import Box from "@mui/material/Box"
import Container from "@mui/material/Container"
import Stack from "@mui/material/Stack"
import Divider from "@mui/material/Divider"
import Typography from "@mui/material/Typography"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import { Publication } from "dicty-graphql-schema"
import {
  useAuthorizedUpdateStrain,
  StrainUpdateErrorType,
  UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import { PublicationDisplay } from "./PublicationDisplay"
import { PublicationReferencePanel } from "./PublicationReferencePanel"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

type PublicationItem = Pick<
  Publication,
  | "id"
  | "pub_date"
  | "journal"
  | "title"
  | "authors"
  | "volume"
  | "pages"
  | "doi"
>

type PublicationFormValues = {
  publication: string
}

type CreatingPublicationFormProperties = {
  /** Strain ID */
  id: string
  /** Existing publications on the strain */
  publications: Array<PublicationItem>
  /** State setter to close the dialog */
  setOpen: Dispatch<SetStateAction<boolean>>
}

/**
 * Reference editor dialog content that allows deleting existing publications
 * (switching the dialog content to a delete confirmation view) and searching/adding
 * new publications via `PublicationReferencePanel`.
 *
 * @param properties - Strain ID, existing publications, and dialog open state setter.
 * @returns The rendered CreatingPublicationForm component.
 */
const CreatingPublicationForm = ({
  id,
  publications,
  setOpen,
}: CreatingPublicationFormProperties) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Option<UpdateStrainError>>(none)
  const [publicationToDelete, setPublicationToDelete] =
    useState<Option<PublicationItem>>(none)
  const update = useAuthorizedUpdateStrain()

  const existingPublicationIds = pipe(
    publications,
    Amap((publication) => publication.id),
  )

  const methods = useForm<PublicationFormValues>({
    mode: "onChange",
    defaultValues: {
      publication: "",
    },
  })

  const publicationValue = methods.watch("publication")
  const trimmedPublication = pipe(publicationValue, trim)

  const submitPublication = (value: string) => {
    if (pipe(existingPublicationIds, Aelem(SEq)(value))) {
      return TEleft({
        errorType: StrainUpdateErrorType.VALIDATION,
        message: "Value already exists",
      })
    }
    return update(id, {
      publications: [...existingPublicationIds, value],
    })
  }

  const handleAdd = () => {
    if (SisEmpty(trimmedPublication)) return
    pipe(
      trimmedPublication,
      TEof,
      tapIO(() => IOof(setLoading(true))),
      TEflatMap(submitPublication),
      TEmatch(
        (errorValue) => {
          setError(some(errorValue))
          setLoading(false)
        },
        () => {
          methods.reset({ publication: "" })
          setLoading(false)
        },
      ),
    )()
  }

  const handleRequestDelete = (publication: PublicationItem) => {
    setPublicationToDelete(some(publication))
  }

  const handleCancelDelete = () => {
    setPublicationToDelete(none)
  }

  const handleConfirmDelete = (publicationIdToDelete: string) => {
    pipe(
      existingPublicationIds,
      Afilter((publicationId) => publicationId !== publicationIdToDelete),
      TEof,
      tapIO(() => IOof(setLoading(true))),
      TEflatMap((filteredIds) => update(id, { publications: filteredIds })),
      TEmatch(
        (errorValue) => {
          setError(some(errorValue))
          setLoading(false)
        },
        () => {
          setLoading(false)
          setPublicationToDelete(none)
        },
      ),
    )()
  }

  const handleClose = () => {
    setOpen(false)
  }

  const handleCloseSnackbar = () => {
    setError(none)
  }

  const loadingIndicator = pipe(
    loading,
    Bmatch(
      () => <></>,
      () => <CircularProgress size={20} sx={{ color: "primary.main" }} />,
    ),
  )

  return (
    <FormProvider {...methods}>
      <Container sx={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        {pipe(
          publicationToDelete,
          Omatch(
            () => (
              <Stack direction="column" spacing={2}>
                <Typography variant="h3">Edit References</Typography>
                {pipe(
                  publications,
                  Amatch(
                    () => <></>,
                    (publicationList) => (
                      <>
                        <Stack direction="column" spacing={2}>
                          {pipe(
                            publicationList,
                            Amap((publication) => (
                              <Stack
                                key={publication.id}
                                direction="row"
                                alignItems="center"
                                justifyContent="space-between"
                                flexWrap="nowrap"
                                spacing={1}
                                rowGap={1}>
                                <PublicationDisplay publication={publication} />
                                <Button
                                  variant="contained"
                                  color="error"
                                  size="small"
                                  onClick={() =>
                                    handleRequestDelete(publication)
                                  }>
                                  Delete
                                </Button>
                              </Stack>
                            )),
                          )}
                        </Stack>
                        <Divider />
                      </>
                    ),
                  ),
                )}
                <Box>
                  <PublicationReferencePanel />
                </Box>
                <Stack
                  direction="row"
                  spacing={1}
                  // justifyContent="flex-end"
                  alignItems="center">
                  {loadingIndicator}
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={handleAdd}
                    disabled={SisEmpty(trimmedPublication) || loading}>
                    Add
                  </Button>
                  <Button
                    variant="contained"
                    color="inherit"
                    onClick={handleClose}>
                    Cancel
                  </Button>
                </Stack>
              </Stack>
            ),
            (selectedPublication) => (
              <Stack direction="column" spacing={2}>
                <Typography variant="h3">Delete Reference</Typography>
                <Typography variant="body1">
                  Are you sure you want to delete this reference?
                </Typography>
                <PublicationDisplay publication={selectedPublication} />
                <Stack
                  direction="row"
                  spacing={1}
                  justifyContent="flex-end"
                  alignItems="center">
                  {loadingIndicator}
                  <Button
                    variant="contained"
                    color="error"
                    disabled={loading}
                    onClick={() => handleConfirmDelete(selectedPublication.id)}>
                    Delete
                  </Button>
                  <Button
                    variant="contained"
                    color="inherit"
                    disabled={loading}
                    onClick={handleCancelDelete}>
                    Cancel
                  </Button>
                </Stack>
              </Stack>
            ),
          ),
        )}
      </Container>
      {pipe(
        error,
        Omatch(
          () => <></>,
          ({ message }) => (
            <StrainEditErrorAlert
              open
              message={message}
              handleClose={handleCloseSnackbar}
            />
          ),
        ),
      )}
    </FormProvider>
  )
}

export {
  CreatingPublicationForm,
  type CreatingPublicationFormProperties,
  type PublicationItem,
}
