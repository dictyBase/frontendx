import { identity, pipe } from "fp-ts/function"
import {
  and,
  contramap as Pcontramap,
  not,
  type Predicate,
} from "fp-ts/Predicate"
import { isEmpty as SisEmpty, Ord as SOrd } from "fp-ts/string"
import {
  filter as Afilter,
  filterMap as AfilterMap,
  head as Ahead,
  sort as Asort,
} from "fp-ts/Array"
import {
  type Option,
  none,
  some,
  fromNullable as OfromNullable,
  fromPredicate as OfromPredicate,
  flatMap as OflatMap,
  getOrElse as OgetOrElse,
  map as Omap,
  match as Omatch,
} from "fp-ts/Option"
import {
  type TaskEither,
  tryCatch as TEtryCatch,
  filterOrElse as TEfilterOrElse,
  flatMap as TEflatMap,
  map as TEmap,
} from "fp-ts/TaskEither"
import { match as Ematch } from "fp-ts/Either"
import { notEqualString, stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"

const GENETIC_MODIFICATION_JSON_URL =
  "https://raw.githubusercontent.com/dictyBase/migration-data/master/obograph-json/dicty_genetic_modification.json"

const ROOT_GENETIC_MODIFICATION_LABEL = "genetic modification"
const CLASS_NODE_TYPE = "CLASS"

type OboGraphNode = {
  id?: string
  type?: string
  lbl?: string
}

type OboGraph = {
  nodes?: Array<OboGraphNode>
}

type OboGraphDocument = {
  graphs?: Array<OboGraph>
}

type TrackedPromise<T> = Promise<T> & {
  status?: "pending" | "fulfilled" | "rejected"
  value?: T
}

const isNotRootLabel: Predicate<string> = notEqualString(
  ROOT_GENETIC_MODIFICATION_LABEL,
)
const isNonEmptyLabel: Predicate<string> = not(SisEmpty)
const isUsableNodeLabel: Predicate<string> = pipe(
  isNonEmptyLabel,
  and(isNotRootLabel),
)

const getNodeType = (node: OboGraphNode): string =>
  pipe(
    node.type,
    OfromNullable,
    OgetOrElse(() => ""),
  )

const getNodeLabel = (node: OboGraphNode): string =>
  pipe(
    node.lbl,
    OfromNullable,
    OgetOrElse(() => ""),
  )

const isClassNode: Predicate<OboGraphNode> = pipe(
  stringEq(CLASS_NODE_TYPE),
  Pcontramap(getNodeType),
)

const hasUsableNodeLabel: Predicate<OboGraphNode> = pipe(
  isUsableNodeLabel,
  Pcontramap(getNodeLabel),
)

const isGeneticModificationClassNode: Predicate<OboGraphNode> = pipe(
  isClassNode,
  and(hasUsableNodeLabel),
)

/**
 * Extracts and alphabetically sorts the genetic modification class labels
 * from an OBO Graph JSON document, excluding the root ontology term.
 *
 * @param document - Parsed OBO Graph JSON document.
 * @returns Sorted array of genetic modification option labels.
 */
const extractGeneticModificationOptions = (
  document: OboGraphDocument,
): Array<string> =>
  pipe(
    document.graphs,
    OfromNullable,
    OflatMap(Ahead),
    OflatMap((graph) => OfromNullable(graph.nodes)),
    Omap(Afilter(isGeneticModificationClassNode)),
    Omap(
      AfilterMap((node: OboGraphNode) =>
        pipe(
          node.lbl,
          OfromNullable,
          OflatMap(OfromPredicate(isUsableNodeLabel)),
        ),
      ),
    ),
    Omap(Asort(SOrd)),
    OgetOrElse((): Array<string> => []),
  )

/**
 * Fetches and parses the genetic modification options from the OBO Graph JSON URL.
 *
 * @returns A `TaskEither` resolving to the sorted array of genetic modification labels.
 */
const fetchGeneticModificationOptions = (): TaskEither<Error, Array<string>> =>
  pipe(
    TEtryCatch(
      () => fetch(GENETIC_MODIFICATION_JSON_URL),
      () => new Error("Network error fetching genetic modification options"),
    ),
    TEfilterOrElse(
      (response) => response.ok,
      (response) => new Error(`HTTP ${response.status}`),
    ),
    TEflatMap((response) =>
      TEtryCatch(
        () => response.json() as Promise<OboGraphDocument>,
        () => new Error("Failed to parse genetic modification JSON"),
      ),
    ),
    TEmap(extractGeneticModificationOptions),
  )

let cachedOptionsPromise: Option<TrackedPromise<Array<string>>> = none

/**
 * Creates a React 19 `use()`-compatible tracked Promise that resolves to the
 * genetic modification options (or `[]` on network failure) and records
 * `status: "fulfilled"` and `value` so settled promises are read synchronously.
 *
 * @returns Tracked Promise of genetic modification option strings.
 */
const createTrackedOptionsPromise = (): TrackedPromise<Array<string>> => {
  const trackedPromise: TrackedPromise<Array<string>> = (async () => {
    const result = await pipe(fetchGeneticModificationOptions(), runTask)
    return pipe(
      result,
      Ematch((): Array<string> => [], identity),
    )
  })()
  const attachFulfilledValue = async () => {
    const resolved = await trackedPromise
    trackedPromise.status = "fulfilled"
    trackedPromise.value = resolved
  }
  trackedPromise.status = "pending"
  attachFulfilledValue()
  return trackedPromise
}

/**
 * Non-blockingly starts or returns the cached Promise of genetic modification
 * options for consumption by React 19's `use(promise)`.
 *
 * @returns Cached Promise resolving to the sorted genetic modification options.
 */
const preloadGeneticModificationOptions = (): Promise<Array<string>> =>
  pipe(
    cachedOptionsPromise,
    Omatch(
      () => {
        const nextPromise = createTrackedOptionsPromise()
        cachedOptionsPromise = some(nextPromise)
        return nextPromise
      },
      (existingPromise) => existingPromise,
    ),
  )

/**
 * Resets the cached genetic modification options Promise.
 */
const clearGeneticModificationOptionsCache = (): void => {
  cachedOptionsPromise = none
}

export {
  GENETIC_MODIFICATION_JSON_URL,
  extractGeneticModificationOptions,
  fetchGeneticModificationOptions,
  preloadGeneticModificationOptions,
  clearGeneticModificationOptionsCache,
  type OboGraphDocument,
}
