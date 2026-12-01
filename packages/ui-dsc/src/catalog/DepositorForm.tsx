import { Dispatch, SetStateAction, ChangeEvent, useState } from "react"
import { pipe } from "fp-ts/function"
import { trim, isEmpty as SisEmpty } from "fp-ts/string"
import { match as Bmatch } from "fp-ts/boolean"
import {
  flatMap as TEflatMap,
  of as TEof,
  tapIO,
  match as TEmatch,
} from "fp-ts/TaskEither"
import { of as IOof } from "fp-ts/IO"
import {
  Option,
  none,
  some,
  fromNullable as OfromNullable,
  match as Omatch,
} from "fp-ts/Option"
import { match, P } from "ts-pattern"
import { blue, green, red, yellow } from "@mui/material/colors"
import Container from "@mui/material/Container"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline"
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline"
import SearchIcon from "@mui/icons-material/Search"
import { useUserByEmailLazyQuery } from "dicty-graphql-schema"
import {
  useAuthorizedUpdateStrain,
  UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

type DepositorFormProperties = {
  /** Strain ID being edited */
  id: string
  /** State setter to close the dialog */
  setOpen: Dispatch<SetStateAction<boolean>>
}

/**
 * Dialog form that uses `useUserByEmailLazyQuery` to search for a depositor
 * by email address, then updates the strain record via `useAuthorizedUpdateStrain`.
 *
 * @param properties - Strain ID and dialog open state setter.
 * @returns The rendered DepositorForm component.
 */
const DepositorForm = ({ id, setOpen }: DepositorFormProperties) => {
  const [emailQuery, setEmailQuery] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<Option<UpdateStrainError>>(none)

  const [getUserByEmail, userResult] = useUserByEmailLazyQuery()
  const update = useAuthorizedUpdateStrain()

  const handleEmailChange = ({
    currentTarget: { value },
  }: ChangeEvent<HTMLInputElement>) => {
    setEmailQuery(value)
    const trimmed = pipe(value, trim)
    if (!SisEmpty(trimmed)) {
      getUserByEmail({
        variables: {
          email: trimmed,
        },
      })
    }
  }

  const trimmedEmail = pipe(emailQuery, trim)
  const isQueryEmpty = SisEmpty(trimmedEmail)

  const matchedUser = pipe(
    isQueryEmpty,
    Bmatch(
      () => pipe(userResult.data?.userByEmail, OfromNullable),
      () => none,
    ),
  )

  const handleSave = () => {
    pipe(
      matchedUser,
      Omatch(
        () => {},
        (user) => {
          pipe(
            user.email,
            TEof,
            tapIO(() => IOof(setSaving(true))),
            TEflatMap((depositorEmail) =>
              update(id, { depositor: depositorEmail }),
            ),
            TEmatch(
              (errorValue) => {
                setSaveError(some(errorValue))
                setSaving(false)
              },
              () => {
                setSaving(false)
                setOpen(false)
              },
            ),
          )()
        },
      ),
    )
  }

  const handleCancel = () => {
    setOpen(false)
  }

  const handleCloseSnackbar = () => {
    setSaveError(none)
  }

  const isSaveDisabled = pipe(
    matchedUser,
    Omatch(
      () => true,
      () => saving || userResult.loading,
    ),
  )

  const searchStatusContent = match({
    isQueryEmpty,
    loading: userResult.loading,
    error: userResult.error,
    user: userResult.data?.userByEmail,
  })
    .with({ isQueryEmpty: true }, () => (
      <Container
        sx={{
          backgroundColor: yellow[50],
          borderRadius: "0.5rem",
          paddingTop: "0.5rem",
          paddingBottom: "0.5rem",
          fontWeight: 600,
        }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <SearchIcon />
          <Typography variant="body2">
            Enter a user email to search for a depositor
          </Typography>
        </Stack>
      </Container>
    ))
    .with({ loading: true }, () => (
      <Container
        sx={{
          backgroundColor: blue[50],
          borderRadius: "0.5rem",
          paddingTop: "0.5rem",
          paddingBottom: "0.5rem",
          fontWeight: 600,
        }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress
            thickness={5.4}
            size={20}
            sx={{ color: "secondary.dark" }}
          />
          <Typography variant="body2">Searching Users...</Typography>
        </Stack>
      </Container>
    ))
    .with({ error: P.not(undefined) }, () => (
      <Container
        sx={{
          backgroundColor: red[50],
          borderRadius: "0.5rem",
          paddingTop: "0.5rem",
          paddingBottom: "0.5rem",
          fontWeight: 600,
        }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <ErrorOutlineIcon />
          <Typography variant="body2">
            {`Could not find user with email "${trimmedEmail}"`}
          </Typography>
        </Stack>
      </Container>
    ))
    .with({ user: P.select(P.not(P.nullish)) }, (user) => (
      <Container
        sx={{
          backgroundColor: green[50],
          borderRadius: "0.5rem",
          paddingTop: "0.5rem",
          paddingBottom: "0.5rem",
        }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <CheckCircleOutlineIcon />
          <Typography variant="body2">
            {`${user.first_name} ${user.last_name} (${user.email})`}
          </Typography>
        </Stack>
      </Container>
    ))
    .otherwise(() => <></>)

  return (
    <>
      <Container sx={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        <Stack direction="column" spacing={2}>
          <Typography variant="h3">Select Depositor</Typography>
          <TextField
            autoFocus
            fullWidth
            size="small"
            variant="outlined"
            label="Search User by Email"
            value={emailQuery}
            onChange={handleEmailChange}
          />
          {searchStatusContent}
          <Stack
            direction="row"
            spacing={1}
            justifyContent="flex-end"
            alignItems="center">
            {pipe(
              saving,
              Bmatch(
                () => <></>,
                () => (
                  <CircularProgress
                    size={20}
                    sx={{ color: "secondary.dark" }}
                  />
                ),
              ),
            )}
            <Button
              variant="contained"
              color="primary"
              onClick={handleSave}
              disabled={isSaveDisabled}>
              Save
            </Button>
            <Button variant="contained" color="inherit" onClick={handleCancel}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Container>
      {pipe(
        saveError,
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
    </>
  )
}

export { DepositorForm, type DepositorFormProperties }
