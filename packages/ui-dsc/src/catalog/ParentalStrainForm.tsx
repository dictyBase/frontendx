import { Dispatch, SetStateAction, ChangeEvent, useState } from "react"
import { pipe } from "fp-ts/function"
import { trim, isEmpty as SisEmpty } from "fp-ts/string"
import { map as Amap, match as Amatch } from "fp-ts/Array"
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
  isNone,
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  map as Omap,
  match as Omatch,
} from "fp-ts/Option"
import { match, P } from "ts-pattern"
import { blue, green, red, yellow } from "@mui/material/colors"
import Container from "@mui/material/Container"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import List from "@mui/material/List"
import ListItemButton from "@mui/material/ListItemButton"
import ListItemText from "@mui/material/ListItemText"
import Typography from "@mui/material/Typography"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline"
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline"
import SearchIcon from "@mui/icons-material/Search"
import {
  StockEntityType,
  StockSearchResult,
  useSearchStocksLazyQuery,
} from "dicty-graphql-schema"
import {
  useAuthorizedUpdateStrain,
  UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"

const SEARCH_LIMIT = 10

type ParentStrainSummary = {
  id: string
  label: string
}

type SelectedStrain = {
  id: string
  label: string
}

type ParentalStrainFormProperties = {
  /** Strain ID being edited */
  id: string
  /** Current parental strain if present */
  currentParent?: ParentStrainSummary | null
  /** State setter to close the dialog */
  setOpen: Dispatch<SetStateAction<boolean>>
}

/**
 * Dialog form that uses `useSearchStocksLazyQuery` to search for and select a
 * parental strain, then updates the strain record via `useAuthorizedUpdateStrain`.
 *
 * @param properties - Strain ID, optional current parent, and dialog state setter.
 * @returns The rendered ParentalStrainForm component.
 */
const ParentalStrainForm = ({
  id,
  currentParent,
  setOpen,
}: ParentalStrainFormProperties) => {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedStrain, setSelectedStrain] =
    useState<Option<SelectedStrain>>(none)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<Option<UpdateStrainError>>(none)

  const [searchStocks, searchResult] = useSearchStocksLazyQuery()
  const update = useAuthorizedUpdateStrain()

  const currentParentId = pipe(
    currentParent,
    OfromNullable,
    Omap((parent) => parent.id),
    OgetOrElse(() => ""),
  )

  const handleSearchChange = ({
    currentTarget: { value },
  }: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(value)
    const trimmed = pipe(value, trim)
    if (!SisEmpty(trimmed)) {
      searchStocks({
        variables: {
          query: trimmed,
          entity: StockEntityType.Strain,
          limit: SEARCH_LIMIT,
        },
      })
    }
  }

  const handleSelectStrain = (strain: StockSearchResult) => {
    setSelectedStrain(
      some({
        id: strain.id,
        label: strain.stock_label,
      }),
    )
  }

  const handleSave = () => {
    pipe(
      selectedStrain,
      Omatch(
        () => {},
        (chosen) => {
          if (chosen.id === currentParentId) return
          pipe(
            chosen.id,
            TEof,
            tapIO(() => IOof(setSaving(true))),
            TEflatMap((parentId) => update(id, { parent: parentId })),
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

  const trimmedQuery = pipe(searchQuery, trim)
  const isQueryEmpty = SisEmpty(trimmedQuery)

  const isSaveDisabled = pipe(
    selectedStrain,
    Omatch(
      () => true,
      (chosen) =>
        chosen.id === currentParentId || saving || isNone(selectedStrain),
    ),
  )

  const searchStatusContent = match({
    isQueryEmpty,
    loading: searchResult.loading,
    error: searchResult.error,
    results: searchResult.data?.searchStocks?.results,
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
          <Typography variant="body2">Search for a strain</Typography>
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
            sx={{ color: "secondary.dark" }}
            thickness={5.4}
            size={20}
          />
          <Typography variant="body2">Searching Strains...</Typography>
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
            {`Could not search strains for "${trimmedQuery}"`}
          </Typography>
        </Stack>
      </Container>
    ))
    .with({ results: P.select(P.array()) }, (results) =>
      pipe(
        results,
        Amatch(
          () => (
            <Container
              sx={{
                backgroundColor: yellow[50],
                borderRadius: "0.5rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
              }}>
              <Typography variant="body2">
                {`No strains found matching "${trimmedQuery}"`}
              </Typography>
            </Container>
          ),
          (strainResults) => (
            <List
              dense
              sx={{
                maxHeight: 240,
                overflowY: "auto",
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1,
              }}>
              {pipe(
                strainResults,
                Amap((strain) => {
                  const isSelected = pipe(
                    selectedStrain,
                    Omatch(
                      () => false,
                      (chosen) => chosen.id === strain.id,
                    ),
                  )
                  return (
                    <ListItemButton
                      key={`${strain.id}-${strain.field}`}
                      selected={isSelected}
                      onClick={() => handleSelectStrain(strain)}>
                      <ListItemText
                        primary={`${strain.stock_label} (${strain.id})`}
                        secondary={strain.summary}
                      />
                    </ListItemButton>
                  )
                }),
              )}
            </List>
          ),
        ),
      ),
    )
    .otherwise(() => <></>)

  return (
    <>
      <Container sx={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        <Stack direction="column" spacing={2}>
          <Typography variant="h3">Select Parental Strain</Typography>
          <TextField
            autoFocus
            fullWidth
            size="small"
            variant="outlined"
            label="Search Strains"
            value={searchQuery}
            onChange={handleSearchChange}
          />
          {searchStatusContent}
          {pipe(
            selectedStrain,
            Omatch(
              () => <></>,
              (chosen) => (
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
                      {`Selected: ${chosen.label} (${chosen.id})`}
                    </Typography>
                  </Stack>
                </Container>
              ),
            ),
          )}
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

export {
  ParentalStrainForm,
  type ParentalStrainFormProperties,
  type ParentStrainSummary,
}
