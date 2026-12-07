import {
  type Dispatch,
  type SetStateAction,
  type ChangeEvent,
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
import { map as Amap, match as Amatch } from "fp-ts/Array"
import {
  flatMap as TEflatMap,
  of as TEof,
  tapIO,
  match as TEmatch,
} from "fp-ts/TaskEither"
import { of as IOof } from "fp-ts/IO"
import {
  type Option,
  none,
  some,
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  map as Omap,
  match as Omatch,
} from "fp-ts/Option"
import { fromOptionNode, whenNode } from "@dictybase/fp-ts-loom/node"
import { when } from "@dictybase/fp-ts-loom/handler"
import {
  minStringLength,
  notEqualString,
  stringEq,
} from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"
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
  type StockSearchResult,
  useSearchStocksLazyQuery,
} from "dicty-graphql-schema"
import {
  useAuthorizedUpdateStrain,
  type UpdateStrainError,
} from "./useAuthorizedUpdateStrain"
import { StrainEditErrorAlert } from "./StrainEditErrorAlert"
import { formatFormattedString } from "../utils/formatFormattedString"

type ParentStrainSummary = {
  id: string
  label: string
}

type SelectedStrain = {
  id: string
  label: string
}

type SaveEligibilityState = {
  selected: Option<SelectedStrain>
  saving: boolean
}

const isFalse: Predicate<boolean> = not(identity)
const isNonEmptyQuery: Predicate<string> = minStringLength(1)
const isQueryEmptyPredicate: Predicate<string> = not(isNonEmptyQuery)

const isNotSaving: Predicate<SaveEligibilityState> = pipe(
  isFalse,
  Pcontramap(({ saving }: SaveEligibilityState) => saving),
)

const buildCanSaveParentPredicate = (
  currentParentId: string,
): Predicate<SaveEligibilityState> => {
  const isDifferentFromCurrent = notEqualString(currentParentId)
  const hasValidSelectedStrain: Predicate<SaveEligibilityState> = ({
    selected,
  }) =>
    pipe(
      selected,
      Omap(({ id }) => isDifferentFromCurrent(id)),
      OgetOrElse(() => false),
    )
  return pipe(hasValidSelectedStrain, and(isNotSaving))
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
 * Dialog form that uses the `searchStocks` query (`useSearchStocksQuery`) to
 * search for a parental strain, displays each matching strain's Strain Descriptor
 * and ID, and updates the strain record via `useAuthorizedUpdateStrain`.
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

  const trimmedQuery = pipe(searchQuery, Strim)
  const isQueryEmpty = isQueryEmptyPredicate(trimmedQuery)

  const currentParentId = pipe(
    currentParent,
    OfromNullable,
    Omap((parent) => parent.id),
    OgetOrElse(() => ""),
  )

  const canSave = buildCanSaveParentPredicate(currentParentId)
  const isSaveDisabled = pipe(canSave, not)
  const saveState: SaveEligibilityState = {
    selected: selectedStrain,
    saving,
  }

  const triggerSearch = pipe((query: string) => {
    searchStocks({
      variables: {
        query,
        entity: StockEntityType.Strain,
      },
    })
  }, when(isNonEmptyQuery))

  const handleSearchChange = ({
    currentTarget: { value },
  }: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(value)
    triggerSearch(pipe(value, Strim))
  }

  const handleSelectStrain = (strain: StockSearchResult) => {
    setSelectedStrain(
      some({
        id: strain.id,
        label: strain.stock_label,
      }),
    )
  }

  const handleSave = pipe(
    () => {
      pipe(
        selectedStrain,
        Omatch(
          () => {},
          (chosen) => {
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
              runTask,
            )
          },
        ),
      )
    },
    when(() => canSave(saveState)),
  )

  const handleCancel = () => {
    setOpen(false)
  }

  const handleCloseSnackbar = () => {
    setSaveError(none)
  }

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
                    Omap(
                      pipe(
                        stringEq(strain.id),
                        Pcontramap((chosen: SelectedStrain) => chosen.id),
                      ),
                    ),
                    OgetOrElse(() => false),
                  )
                  return (
                    <ListItemButton
                      key={`${strain.id}-${strain.field}`}
                      selected={isSelected}
                      onClick={() => handleSelectStrain(strain)}>
                      <ListItemText
                        primary={formatFormattedString(strain.stock_label)}
                        secondary={strain.id}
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
            Omap(
              (chosen): ReactNode => (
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
            fromOptionNode,
          )}
          <Stack
            direction="row"
            spacing={1}
            justifyContent="flex-end"
            alignItems="center">
            {whenNode(saving)(() => (
              <CircularProgress size={20} sx={{ color: "secondary.dark" }} />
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
      </Container>
      {pipe(
        saveError,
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
  ParentalStrainForm,
  type ParentalStrainFormProperties,
  type ParentStrainSummary,
}
