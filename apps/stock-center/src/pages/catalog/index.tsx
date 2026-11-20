import {
  memo,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ChangeEventHandler,
} from "react"
import {
  Container,
  Box,
  TextField,
  InputAdornment,
  Typography,
  Paper,
  Link as MuiLink,
} from "@mui/material"
import ArrowBackIcon from "@mui/icons-material/ArrowBack"
import SearchIcon from "@mui/icons-material/Search"
import { Link, useSearchParams, useNavigate } from "react-router-dom"
import { P, match } from "ts-pattern"
import { pipe } from "fp-ts/function"
import {
  type Option,
  some,
  none,
  orElse as OorElse,
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
  map as Omap,
  flatMap as OflatMap,
  match as Omatch,
  toUndefined as OtoUndefined,
} from "fp-ts/Option"
import { match as Ematch } from "fp-ts/Either"
import {
  match as Amatch,
  findFirst as AfindFirst,
  filter as Afilter,
  map as Amap,
} from "fp-ts/Array"
import type { NonEmptyArray } from "fp-ts/NonEmptyArray"
import {
  type ReadonlyNonEmptyArray,
  head as RNEAhead,
  map as RNEAmap,
} from "fp-ts/ReadonlyNonEmptyArray"
import { MonoidAny as BMonoidAny, match as Bmatch } from "fp-ts/boolean"
import {
  type StockSearchResult,
  StockEntityType,
  useSearchStocksLazyQuery,
} from "dicty-graphql-schema"
import { useIntersectionObserver } from "@dictybase/hook"
import {
  EmptyCatalog,
  ErrorDisplay,
  ScrollToTop,
  CatalogListLoader,
  CatalogResultsTable,
  SearchResultsTable,
  CatalogViewSwitcher,
  fromCatalogItem,
  fromStockSearchResult,
  type CatalogView,
} from "@dictybase/ui-dsc"
import { CatalogList } from "../../components/CatalogList"
import {
  CatalogFilterSelector,
  type FilterOption,
  type FilterGroupOption,
} from "../../components/CatalogFilterSelector"
import { CatalogRecentSearches } from "../../components/CatalogRecentSearches"
import { AddToCartButtonHandler } from "../../components/AddToCartButtonHandler"
import {
  getCountFetcher,
  type ApiCounts,
  type EntityCounts,
} from "../../features/NewHome/StatsBanner"
import { useInitialSearchResults } from "../../hooks/useInitialSearchResults"

const CATALOG_FONT_FAMILY = [
  "-apple-system",
  "BlinkMacSystemFont",
  '"Segoe UI"',
  '"Roboto"',
  '"Oxygen"',
  '"Ubuntu"',
  '"Cantarell"',
  '"Fira Sans"',
  '"Droid Sans"',
  '"Helvetica Neue"',
  "sans-serif",
].join(",")

/** URL search parameter key for the full-text query string. */
const QUERY_PARAM = "q"

/** URL search parameter key for the group type filter. */
const GROUP_PARAM = "group"

/** Entity type values for filtering stock results. */
const ENTITY_STRAIN = "strain"
const ENTITY_PLASMID = "plasmid"
const ENTITY_ALL = "all"

/** Debounce delay in milliseconds before the URL param (and query) updates. */
const DEBOUNCE_DELAY_MS = 400

/** Minimum number of characters required before a search query fires. */
const MIN_CHARS = 3

/** Maximum number of results to request from the API per search. */
const SEARCH_LIMIT = 50

/** Catalog results view mode values. */
const VIEW_LIST: CatalogView = "list"
const VIEW_TABLE: CatalogView = "table"

/** Message displayed when no catalog items match the active search or filters. */
const EMPTY_CATALOG_MESSAGE =
  "No results found. Try searching with different terms."

/**
 * The catalog entity is modelled as a resource rather than a query parameter.
 * Each entity value is backed by its own stable route.
 */
type Entity = "all" | "strain" | "plasmid"

/**
 * Maps each catalog entity to its resource route (relative to the stock
 * center basename). The entity switcher navigates between these routes.
 */
const ENTITY_ROUTE: Record<Entity, string> = {
  all: "/catalog",
  strain: "/strains",
  plasmid: "/plasmids",
}

/** Page heading shown across all catalog routes. */
const PAGE_HEADING = "Catalog Search"

const TEXT_MUTED_COLOR = "#a0aec0"

type InitialCountState =
  | { _tag: "loading" }
  | { _tag: "error" }
  | { _tag: "data"; counts: ApiCounts }

/** Search input placeholder shown per entity resource. */
const SEARCH_PLACEHOLDER: Record<Entity, string> = {
  all: "Search strains and plasmids…",
  strain: "Search strains…",
  plasmid: "Search plasmids…",
}

/** Filter options mapping display labels to entity URL param values. */
const catalogEntityFilterOptions: NonEmptyArray<FilterOption> = [
  { value: ENTITY_ALL, label: "All Results" },
  {
    value: ENTITY_STRAIN,
    label: "Strains",
    groups: [
      {
        label: "All Strains",
        value: ENTITY_ALL,
      },
      {
        label: "Regular Strains",
        value: "regular",
      },
      {
        label: "GWDI Strains",
        value: "gwdi",
      },
      {
        label: "Bacterial Strains",
        value: "bacterial",
      },
    ],
  },
  {
    value: ENTITY_PLASMID,
    label: "Plasmids",
    groups: [
      {
        label: "All Plasmids",
        value: ENTITY_ALL,
      },
      {
        label: "Regular Plasmids",
        value: "regular",
      },
      {
        label: "Golden Braid Plasmids",
        value: "goldenbraid",
      },
    ],
  },
]

/**
 * Maps the `entity` resource value to its corresponding `StockEntityType`
 * for use in the GraphQL query variables.
 * Returns `undefined` when the "all" option is selected so the API
 * returns results for every entity type.
 *
 * @param entity - The catalog entity resource value.
 * @returns A `StockEntityType` enum value, or `undefined` for "all".
 */
const toStockEntityType = (entity: string): StockEntityType | undefined =>
  match(entity)
    .with(ENTITY_STRAIN, () => StockEntityType.Strain)
    .with(ENTITY_PLASMID, () => StockEntityType.Plasmid)
    .otherwise(() => undefined)

const stockGroupFilter =
  (group: string) =>
  ({ stock_type }: StockSearchResult): boolean =>
    match(group)
      .with(ENTITY_ALL, () => true)
      .otherwise(() => group === stock_type)

/**
 * Builds a predicate that filters stock items by inventory availability when
 * the "Only In Stock" filter is active.
 *
 * @param onlyInStock - Whether to restrict results to in-stock items.
 * @returns A predicate returning `true` for all items when `onlyInStock` is
 *   `false`, or only items with `in_stock: true` when `onlyInStock` is `true`.
 */
const inStockFilter =
  (onlyInStock: boolean) =>
  <T extends { in_stock: boolean }>({ in_stock }: T): boolean =>
    pipe(
      onlyInStock,
      Bmatch(
        () => true,
        () => in_stock,
      ),
    )

const parseCount = (value: string): number => {
  const parsed = Number.parseInt(value, 10)
  return pipe(
    Number.isNaN(parsed),
    Bmatch(
      () => parsed,
      () => 0,
    ),
  )
}

const getSubtypeCount = (
  entityCounts: EntityCounts,
  subtypeName: string,
): number =>
  match(subtypeName)
    .with(ENTITY_ALL, () => parseCount(entityCounts.total))
    .otherwise(() =>
      pipe(
        entityCounts.subtypes,
        OfromNullable,
        OflatMap(AfindFirst(({ name }) => name === subtypeName)),
        Omap(({ count }) => parseCount(count)),
        OgetOrElse(() => 0),
      ),
    )

const applyApiCountsToGroups = (
  groups: ReadonlyNonEmptyArray<FilterGroupOption> | undefined,
  entityCounts: EntityCounts,
): ReadonlyNonEmptyArray<FilterGroupOption> | undefined =>
  pipe(
    groups,
    OfromNullable,
    Omap(
      RNEAmap((groupOption) => ({
        ...groupOption,
        count: some(getSubtypeCount(entityCounts, groupOption.value)),
      })),
    ),
    OtoUndefined,
  )

const applyApiCountsToOptions = (
  options: ReadonlyNonEmptyArray<FilterOption>,
  counts: ApiCounts,
): ReadonlyNonEmptyArray<FilterOption> => {
  const strainTotal = parseCount(counts.strains.total)
  const plasmidTotal = parseCount(counts.plasmids.total)

  return pipe(
    options,
    RNEAmap((option) =>
      match(option.value)
        .with(ENTITY_STRAIN, () => ({
          ...option,
          count: some(strainTotal),
          groups: applyApiCountsToGroups(option.groups, counts.strains),
        }))
        .with(ENTITY_PLASMID, () => ({
          ...option,
          count: some(plasmidTotal),
          groups: applyApiCountsToGroups(option.groups, counts.plasmids),
        }))
        .otherwise(() => ({
          ...option,
          count: some(strainTotal + plasmidTotal),
          groups: undefined,
        })),
    ),
  )
}

const applyCountsToGroups = (
  groups: ReadonlyNonEmptyArray<FilterGroupOption> | undefined,
  resultsOption: Option<Array<StockSearchResult>>,
): ReadonlyNonEmptyArray<FilterGroupOption> | undefined =>
  pipe(
    groups,
    OfromNullable,
    Omap(
      RNEAmap((groupOption) => ({
        ...groupOption,
        count: pipe(
          resultsOption,
          Omap(
            (results) =>
              pipe(results, Afilter(stockGroupFilter(groupOption.value)))
                .length,
          ),
        ),
      })),
    ),
    OtoUndefined,
  )

const applyCountsToOptions = (
  options: ReadonlyNonEmptyArray<FilterOption>,
  activeEntity: Entity,
  resultsOption: Option<Array<StockSearchResult>>,
): ReadonlyNonEmptyArray<FilterOption> =>
  pipe(
    options,
    RNEAmap((option) =>
      pipe(
        option.value === activeEntity,
        Bmatch(
          () => option,
          () => ({
            ...option,
            count: pipe(
              resultsOption,
              Omap((results) => results.length),
            ),
            groups: applyCountsToGroups(option.groups, resultsOption),
          }),
        ),
      ),
    ),
  )

/**
 * Returns the value of the first group option belonging to an entity.
 *
 * @param entityValue - The entity value to look up.
 * @returns The first group value (i.e. "all"), wrapped in an Option.
 */
const getFirstGroup = (entityValue: string): Option<string> =>
  pipe(
    catalogEntityFilterOptions,
    AfindFirst(({ value }) => value === entityValue),
    OflatMap(({ groups }) => pipe(groups, OfromNullable, Omap(RNEAhead))),
    Omap(({ value }) => value),
  )

type CatalogSearchBoxProperties = {
  placeholder: string
  searchTerm: string
  onSearchTermChange: (nextTerm: string) => void
}

const CatalogSearchBox = memo(
  ({
    placeholder,
    searchTerm,
    onSearchTermChange,
  }: CatalogSearchBoxProperties) => {
    const [inputValue, setInputValue] = useState(searchTerm)

    // Latest values for the debounced write so unrelated updates do not
    // re-trigger the debounce effect.
    const latestSearch = useRef({ searchTerm, onSearchTermChange })
    latestSearch.current = { searchTerm, onSearchTermChange }

    // The last `q` written by this component, used to tell its own updates apart
    // from external url changes such as the navbar catalog links.
    const lastWrittenSearchTerm = useRef(searchTerm)

    // Debounce the text box and notify the parent with the trimmed query.
    useEffect(() => {
      const timer = setTimeout(() => {
        const nextTerm = inputValue.trim()
        const {
          searchTerm: currentTerm,
          onSearchTermChange: handleSearchTermChange,
        } = latestSearch.current
        if (nextTerm === currentTerm) return
        lastWrittenSearchTerm.current = nextTerm
        handleSearchTermChange(nextTerm)
      }, DEBOUNCE_DELAY_MS)
      return () => clearTimeout(timer)
    }, [inputValue])

    // Mirror the url query back into the text box when it changed outside this
    // component, i.e. through the navbar catalog links or back/forward.
    useEffect(() => {
      if (searchTerm === lastWrittenSearchTerm.current) return
      lastWrittenSearchTerm.current = searchTerm
      setInputValue(searchTerm)
    }, [searchTerm])

    return (
      <Box
        sx={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "20px 24px",
          marginBottom: "16px",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
        }}>
        <TextField
          fullWidth
          placeholder={placeholder}
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          inputProps={{ "aria-label": "search the catalog" }}
          // eslint-disable-next-line react/jsx-no-duplicate-props
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: TEXT_MUTED_COLOR }} />
              </InputAdornment>
            ),
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              fontFamily: CATALOG_FONT_FAMILY,
              backgroundColor: "transparent",
              borderRadius: "8px",
              fontSize: "15px",
              color: "#1a202c",
              "&:hover .MuiOutlinedInput-notchedOutline": {
                borderColor: "#cbd5e0",
              },
              "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                borderColor: "#3182ce",
                borderWidth: 2,
              },
            },
            "& .MuiOutlinedInput-notchedOutline": {
              borderColor: "#e2e8f0",
            },
            "& .MuiInputBase-input": {
              "&::placeholder": {
                color: TEXT_MUTED_COLOR,
                opacity: 1,
              },
            },
          }}
        />
      </Box>
    )
  },
)

type CatalogSearchProperties = {
  /**
   * The catalog entity resource this page represents. Defaults to "all",
   * which is the `/catalog` route. `/strains` and `/plasmids` pin their
   * respective entity.
   */
  entity?: Entity
}

/**
 * Full-catalog search page, rendered for each entity resource route
 * (`/catalog`, `/strains`, `/plasmids`).
 *
 * The entity is derived from the route (the slash-based resource) rather than
 * a `?entity=` query parameter. Query parameters operate on the resource:
 * `q` drives the full-text search and `group` filters by stock group. The
 * horizontal entity filter selector navigates between the entity routes,
 * preserving the active `q` while resetting `group` to the target entity's
 * default.
 *
 * Renders a text input that debounces user input into a local `searchTerm`
 * state (and keeps the `q` URL param in sync for shareability), a horizontal
 * collection-ribbon selector for entity + group filtering, and a results
 * display driven by `useSearchStocksLazyQuery`. The query fires only once the
 * search term reaches `MIN_CHARS` characters.
 */
const CatalogSearch = ({ entity = ENTITY_ALL }: CatalogSearchProperties) => {
  const [searchParameters, setSearchParameters] = useSearchParams()
  const navigate = useNavigate()

  // The entity is pinned by the route; the group and query filter live in the
  // url so navigation is the single source of truth.
  const group = pipe(
    searchParameters.get(GROUP_PARAM),
    OfromNullable,
    OorElse(() => getFirstGroup(entity)),
  )
  const searchTerm = pipe(
    searchParameters.get(QUERY_PARAM),
    OfromNullable,
    OgetOrElse(() => ""),
  )

  const [view, setView] = useState<CatalogView>(VIEW_LIST)
  const [onlyInStock, setOnlyInStock] = useState(false)

  const hasQuery = searchTerm.length >= MIN_CHARS

  const [searchStocks, { data, loading, error }] = useSearchStocksLazyQuery()
  const {
    data: initialData,
    loading: loadingInitial,
    nextCursor,
    loadMore,
  } = useInitialSearchResults({
    entity,
    group,
    skip: hasQuery,
  })

  const [initialCountState, setInitialCountState] = useState<InitialCountState>(
    { _tag: "loading" },
  )

  useEffect(() => {
    let active = true
    const run = async () => {
      const countFetcher = getCountFetcher()
      const results = await countFetcher()
      if (!active) return
      pipe(
        results,
        Ematch<Error, ApiCounts, void>(
          () => setInitialCountState({ _tag: "error" }),
          (counts) => setInitialCountState({ _tag: "data", counts }),
        ),
      )
    }
    run()
    return () => {
      active = false
    }
  }, [])

  const rootReference = useRef<HTMLDivElement>(null)
  const listTargetReference = useRef<HTMLDivElement>(null)
  const tableTargetReference = useRef<HTMLTableRowElement>(null)

  const activeTargetReference = match(view)
    .with(VIEW_LIST, () => listTargetReference)
    .with(VIEW_TABLE, () => tableTargetReference)
    .exhaustive()

  const onIntersection = useCallback(
    ([entry]: IntersectionObserverEntry[]) => {
      if (
        hasQuery ||
        nextCursor === 0 ||
        loadingInitial ||
        !entry?.isIntersecting
      ) {
        return
      }
      loadMore()
    },
    [hasQuery, nextCursor, loadingInitial, loadMore],
  )

  useIntersectionObserver({
    target: activeTargetReference,
    onIntersection,
    option: { root: rootReference.current, threshold: 0.1 },
  })

  const filterOptionsWithCounts = useMemo(
    () =>
      match({
        hasQuery,
        loadingSearch: loading,
        searchData: data,
        searchError: error,
        initialCountState,
      })
        .with(
          {
            hasQuery: false,
            initialCountState: { _tag: "data", counts: P.select() },
          },
          (counts) =>
            applyApiCountsToOptions(catalogEntityFilterOptions, counts),
        )
        .with({ hasQuery: false }, () => catalogEntityFilterOptions)
        .with({ hasQuery: true, loadingSearch: true }, () =>
          applyCountsToOptions(catalogEntityFilterOptions, entity, none),
        )
        .with(
          {
            hasQuery: true,
            searchData: { searchStocks: { results: P.select() } },
          },
          (results) =>
            applyCountsToOptions(
              catalogEntityFilterOptions,
              entity,
              some(pipe(results, Afilter(inStockFilter(onlyInStock)))),
            ),
        )
        .with({ hasQuery: true, searchError: P.not(P.nullish) }, () =>
          applyCountsToOptions(catalogEntityFilterOptions, entity, some([])),
        )
        .otherwise(() =>
          applyCountsToOptions(catalogEntityFilterOptions, entity, none),
        ),
    [hasQuery, loading, data, error, entity, onlyInStock, initialCountState],
  )

  const inStockCount = useMemo(
    (): Option<number> =>
      match({
        hasQuery,
        loadingSearch: loading,
        loadingInitial,
        searchData: data,
        searchError: error,
        initialData,
      })
        .with(
          {
            hasQuery: false,
            initialData: P.select(P.not(P.nullish)),
          },
          (items) => some(pipe(items, Afilter(inStockFilter(true))).length),
        )
        .with({ hasQuery: false, loadingInitial: true }, () => none)
        .with({ hasQuery: false }, () => some(0))
        .with({ hasQuery: true, loadingSearch: true }, () => none)
        .with(
          {
            hasQuery: true,
            searchData: { searchStocks: { results: P.select() } },
          },
          (results) =>
            some(
              pipe(
                group,
                Omatch(
                  () => results,
                  (g) => pipe(results, Afilter(stockGroupFilter(g))),
                ),
                Afilter(inStockFilter(true)),
              ).length,
            ),
        )
        .with({ hasQuery: true, searchError: P.not(P.nullish) }, () => some(0))
        .otherwise(() => none),
    [hasQuery, loading, loadingInitial, data, error, initialData, group],
  )

  const onSearchTermChange = useCallback(
    (nextTerm: string) => {
      setSearchParameters(
        (previous) => {
          const next = new URLSearchParams([...previous.entries()])
          if (nextTerm.length >= MIN_CHARS) {
            next.set(QUERY_PARAM, nextTerm)
          } else {
            next.delete(QUERY_PARAM)
          }
          return [...next.entries()]
        },
        { replace: true },
      )
    },
    [setSearchParameters],
  )

  // Fire the lazy query whenever the search term or entity filter changes.
  useEffect(() => {
    if (searchTerm.length >= MIN_CHARS) {
      searchStocks({
        variables: {
          query: searchTerm,
          limit: SEARCH_LIMIT,
          entity: toStockEntityType(entity),
        },
      })
    }
  }, [searchTerm, entity, searchStocks])

  /**
   * Re-fires the last search query; passed to `ErrorDisplay` as the retry
   * callback.
   */
  const refetch = useCallback(() => {
    if (searchTerm.length >= MIN_CHARS) {
      searchStocks({
        variables: {
          query: searchTerm,
          limit: SEARCH_LIMIT,
          entity: toStockEntityType(entity),
        },
      })
    }
  }, [searchTerm, entity, searchStocks])

  /**
   * Handles the entity switcher. Selecting an entity navigates to that
   * entity's resource route, preserving the active `q` while resetting the
   * `group` filter to the target entity's default group.
   */
  const onChangeEntity: ChangeEventHandler<HTMLInputElement> = useCallback(
    ({ currentTarget }) => {
      const nextEntity = currentTarget.value as Entity
      if (nextEntity === entity) return
      const next = new URLSearchParams(searchParameters)
      // Selecting an entity resets the group to that entity's first option.
      next.delete(GROUP_PARAM)
      pipe(
        getFirstGroup(nextEntity),
        Omatch(
          () => {},
          (groupValue) => next.set(GROUP_PARAM, groupValue),
        ),
      )
      const search = next.toString()
      const queryString = search ? `?${search}` : ""
      navigate(`${ENTITY_ROUTE[nextEntity]}${queryString}`)
    },
    [entity, navigate, searchParameters],
  )

  const onChangeGroup: ChangeEventHandler<HTMLInputElement> = useCallback(
    ({ currentTarget }) => {
      setSearchParameters((previous) => {
        const next = new URLSearchParams([...previous.entries()])
        next.set(GROUP_PARAM, currentTarget.value)
        return [...next.entries()]
      })
    },
    [setSearchParameters],
  )

  const onChangeOnlyInStock: ChangeEventHandler<HTMLInputElement> = useCallback(
    ({ currentTarget }) => {
      setOnlyInStock(currentTarget.checked)
    },
    [],
  )

  return (
    <Container
      maxWidth="lg"
      sx={{
        margin: "0 auto",
        padding: "24px",
        pt: 0,
        minHeight: "100vh",
        "& .MuiTypography-root:not(.MuiLink-root), & .MuiToggleButton-root, & .MuiChip-root, & .MuiTableCell-root, & .MuiButton-root":
          {
            fontFamily: CATALOG_FONT_FAMILY,
          },
      }}>
      {/* Return to Home navigation link */}
      <Box sx={{ display: "flex", justifyContent: "flex-start", mb: 2 }}>
        <MuiLink
          component={Link}
          to="/"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: "3px",
            color: "#3182ce",
            fontWeight: 600,
            fontSize: "0.95rem",
            textDecoration: "none",
            "&:hover": {
              textDecoration: "underline",
            },
          }}>
          <ArrowBackIcon fontSize="small" />
          Return to Home
        </MuiLink>
      </Box>

      {/* Page header */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "24px",
        }}>
        <Box
          component="h1"
          sx={{
            fontSize: "32px",
            color: "#1a202c",
            fontWeight: 700,
            margin: 0,
          }}>
          {PAGE_HEADING}
        </Box>
        <CatalogViewSwitcher view={view} onChange={setView} />
      </Box>

      {/* Main content */}
      <Box sx={{ minWidth: 0 }}>
        {/* Search input */}
        <CatalogSearchBox
          placeholder={SEARCH_PLACEHOLDER[entity]}
          searchTerm={searchTerm}
          onSearchTermChange={onSearchTermChange}
        />

        {/* Recent searches */}
        <CatalogRecentSearches
          activeQuery={searchTerm}
          onSelectSearch={onSearchTermChange}
        />

        {/* Horizontal filter selector */}
        <CatalogFilterSelector
          options={filterOptionsWithCounts}
          selectedEntity={entity}
          selectedGroup={group}
          onlyInStock={onlyInStock}
          inStockCount={inStockCount}
          onChangeEntity={onChangeEntity}
          onChangeGroup={onChangeGroup}
          onChangeOnlyInStock={onChangeOnlyInStock}
        />

        {/* Results area — pattern matched against query/loading/data/error */}
        {match({
          initialData,
          data,
          loading: BMonoidAny.concat(loading, loadingInitial),
          error,
          hasQuery,
        })
          .with(
            { hasQuery: false, initialData: P.select(P.not(P.nullish)) },
            (items) =>
              pipe(
                items,
                Afilter(inStockFilter(onlyInStock)),
                Amatch(
                  () => <EmptyCatalog message={EMPTY_CATALOG_MESSAGE} />,
                  (filteredItems) => (
                    <Box ref={rootReference}>
                      {match(view)
                        .with(VIEW_LIST, () => (
                          <CatalogList
                            items={pipe(filteredItems, Amap(fromCatalogItem))}
                            actionComponent={AddToCartButtonHandler}
                            loadMoreRef={listTargetReference}
                            nextCursor={nextCursor}
                          />
                        ))
                        .with(VIEW_TABLE, () => (
                          <CatalogResultsTable
                            items={filteredItems}
                            actionComponent={AddToCartButtonHandler}
                            loadMoreRef={tableTargetReference}
                            nextCursor={nextCursor}
                          />
                        ))
                        .exhaustive()}
                    </Box>
                  ),
                ),
              ),
          )
          .with({ loading: true }, () => <CatalogListLoader />)
          .with({ hasQuery: false }, () => (
            <Paper
              elevation={0}
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                py: "40px",
                borderRadius: "12px",
                border: "2px dashed #e2e8f0",
                backgroundColor: "#f8fafc",
              }}>
              <SearchIcon sx={{ fontSize: 48, color: "#cbd5e0" }} />
              <Typography
                sx={{
                  fontWeight: 600,
                  color: "#4a5568",
                  fontSize: "1rem",
                  lineHeight: 1.6,
                }}>
                Search the Catalog
              </Typography>
              <Typography
                sx={{
                  color: TEXT_MUTED_COLOR,
                  fontSize: "0.875rem",
                  lineHeight: 1.6,
                }}>
                Enter at least 3 characters to get started
              </Typography>
            </Paper>
          ))
          .with(
            { data: { searchStocks: { results: P.select() } } },
            (results) =>
              pipe(
                group,
                Omatch(
                  () => results,
                  (g) => pipe(results, Afilter(stockGroupFilter(g))),
                ),
                Afilter(inStockFilter(onlyInStock)),
                Amatch(
                  () => <EmptyCatalog message={EMPTY_CATALOG_MESSAGE} />,
                  (r) =>
                    match(view)
                      .with(VIEW_LIST, () => (
                        <CatalogList
                          items={pipe(r, Amap(fromStockSearchResult))}
                          actionComponent={AddToCartButtonHandler}
                        />
                      ))
                      .with(VIEW_TABLE, () => (
                        <SearchResultsTable
                          results={r}
                          actionComponent={AddToCartButtonHandler}
                        />
                      ))
                      .exhaustive(),
                ),
              ),
          )
          .with({ error: P.select(P.not(P.nullish)) }, (error_) => (
            <ErrorDisplay error={error_} refetch={refetch} />
          ))
          .otherwise(() => (
            <></>
          ))}
      </Box>

      <ScrollToTop />
    </Container>
  )
}

// eslint-disable-next-line import/no-default-export
export default CatalogSearch
