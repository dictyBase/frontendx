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
  match as TEmatch,
  map as TEmap,
} from "fp-ts/TaskEither"
import { stringEq } from "@dictybase/fp-ts-loom/predicate/ord"
import { runTask } from "@dictybase/fp-ts-loom/run"

const DEFAULT_OBOGRAPH_JSON_BASE_URL =
  "https://raw.githubusercontent.com/dictyBase/migration-data/master/obograph-json"

const CLASS_NODE_TYPE = "CLASS"

const ROOT_ONTOLOGY_LABELS = new Set([
  "genetic modification",
  "mutagenesis method",
  "strain characteristic",
  "Dicty Phenotypes",
  "environmental condition",
  "Dictyostelium Assay",
])

enum OntologyFile {
  GENETIC_MODIFICATION = "dicty_genetic_modification.json",
  MUTAGENESIS_METHOD = "dicty_mutagenesis_method.json",
  STRAIN_CHARACTERISTICS = "dicty_strain_characteristics.json",
  PHENOTYPES = "dicty_phenotypes.json",
  ENVIRONMENT = "dicty_environment.json",
  ASSAY = "dicty_assay.json",
}

type OboGraphNodeMeta = {
  deprecated?: boolean
}

type OboGraphNode = {
  id?: string
  type?: string
  lbl?: string
  meta?: OboGraphNodeMeta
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

/**
 * Resolves the full URL for an OBO Graph JSON file using the
 * `VITE_APP_ONTOLOGY_URL` environment variable.
 *
 * @param filename - OBO Graph JSON filename.
 * @returns Full URL to the OBO Graph JSON resource.
 */
const getOntologyJsonUrl = (filename: OntologyFile | string): string => {
  const baseUrl = pipe(
    import.meta.env.VITE_APP_ONTOLOGY_URL,
    OfromNullable,
    OflatMap(OfromPredicate(not(SisEmpty))),
    OgetOrElse(() => DEFAULT_OBOGRAPH_JSON_BASE_URL),
  )
  return `${baseUrl}/${filename}`
}

const isRootLabel: Predicate<string> = (label) =>
  ROOT_ONTOLOGY_LABELS.has(label)
const isNotRootLabel: Predicate<string> = not(isRootLabel)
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

const isDeprecatedNode: Predicate<OboGraphNode> = (node) =>
  pipe(
    node.meta?.deprecated,
    OfromNullable,
    OgetOrElse(() => false),
  )

const isActiveNode: Predicate<OboGraphNode> = not(isDeprecatedNode)

const isClassNode: Predicate<OboGraphNode> = pipe(
  stringEq(CLASS_NODE_TYPE),
  Pcontramap(getNodeType),
)

const hasUsableNodeLabel: Predicate<OboGraphNode> = pipe(
  isUsableNodeLabel,
  Pcontramap(getNodeLabel),
)

const isOntologyOptionNode: Predicate<OboGraphNode> = pipe(
  isClassNode,
  and(isActiveNode),
  and(hasUsableNodeLabel),
)

/**
 * Extracts and alphabetically sorts the active ontology `CLASS` labels
 * from an OBO Graph JSON document, excluding root ontology terms and deprecated nodes.
 *
 * @param document - Parsed OBO Graph JSON document.
 * @returns Sorted array of ontology option labels.
 */
const extractOntologyOptions = (document: OboGraphDocument): Array<string> =>
  pipe(
    document.graphs,
    OfromNullable,
    OflatMap(Ahead),
    OflatMap((graph) => OfromNullable(graph.nodes)),
    Omap(Afilter(isOntologyOptionNode)),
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
 * Fetches and parses the ontology options from the given OBO Graph JSON URL.
 *
 * @param url - Full URL to the OBO Graph JSON file.
 * @returns A `TaskEither` resolving to the sorted array of ontology labels.
 */
const fetchOntologyOptions = (url: string): TaskEither<Error, Array<string>> =>
  pipe(
    TEtryCatch(
      () => fetch(url),
      () => new Error(`Network error fetching ontology options from ${url}`),
    ),
    TEfilterOrElse(
      (response) => response.ok,
      (response) => new Error(`HTTP ${response.status}`),
    ),
    TEflatMap((response) =>
      TEtryCatch(
        () => response.json() as Promise<OboGraphDocument>,
        () => new Error("Failed to parse ontology JSON"),
      ),
    ),
    TEmap(extractOntologyOptions),
  )

/**
 * Module-level Promise cache keyed by URL for React 19 `use(promise)` consumption.
 */
const optionsPromiseCache = new Map<string, TrackedPromise<Array<string>>>()

/**
 * Creates a React 19 `use()`-compatible tracked Promise for a given ontology URL
 * that records `status: "fulfilled"` and `value` so settled promises are read synchronously.
 *
 * @param url - Full URL to the OBO Graph JSON file.
 * @returns Tracked Promise of ontology option strings.
 */
const createTrackedOntologyPromise = (
  url: string,
): TrackedPromise<Array<string>> => {
  const trackedPromise: TrackedPromise<Array<string>> = pipe(
    fetchOntologyOptions(url),
    TEmatch((): Array<string> => [], identity),
    runTask,
  )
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
 * Non-blockingly starts or returns the cached Promise of ontology options
 * for the given URL, suitable for React 19's `use(promise)`.
 *
 * @param url - Full URL to the OBO Graph JSON file.
 * @returns Cached Promise resolving to the sorted ontology options.
 */
const preloadOntologyOptions = (url: string): Promise<Array<string>> =>
  pipe(
    optionsPromiseCache.get(url),
    OfromNullable,
    Omatch(
      () => {
        const nextPromise = createTrackedOntologyPromise(url)
        optionsPromiseCache.set(url, nextPromise)
        return nextPromise
      },
      (existingPromise) => existingPromise,
    ),
  )

/**
 * Clears the cached ontology option Promises across all URLs.
 */
const clearOntologyOptionsCache = (): void => {
  optionsPromiseCache.clear()
}

export {
  OntologyFile,
  getOntologyJsonUrl,
  extractOntologyOptions,
  fetchOntologyOptions,
  preloadOntologyOptions,
  clearOntologyOptionsCache,
  type OboGraphDocument,
}
