import { vi, test, expect, afterEach } from "vitest"
import { isLeft, right } from "fp-ts/Either"
import {
  OntologyFile,
  getOntologyJsonUrl,
  extractOntologyOptions,
  fetchOntologyOptions,
  preloadOntologyOptions,
  clearOntologyOptionsCache,
} from "../catalog/useOntologyOptions"

const ENDOGENOUS_INSERTION = "endogenous insertion"
const EXOGENOUS_INSERTION = "exogenous insertion"
const HOMOLOGOUS_RECOMBINATION = "homologous recombination"
const CUSTOM_BASE_URL = "https://custom.dictybase.org/obograph-json"

const mockGeneticModificationDocument = {
  graphs: [
    {
      nodes: [
        {
          id: "http://purl.obolibrary.org/obo/DDGENMOD_0000008",
          type: "CLASS",
          lbl: EXOGENOUS_INSERTION,
        },
        {
          id: "http://purl.obolibrary.org/obo/DDGENMOD_0000004",
          type: "CLASS",
          lbl: ENDOGENOUS_INSERTION,
        },
        {
          id: "http://purl.obolibrary.org/obo/DDGENMOD_0000001",
          type: "CLASS",
          lbl: "genetic modification",
        },
        {
          id: "http://purl.obolibrary.org/obo/DDSTRAINCHAR_0000018",
          type: "CLASS",
          lbl: "obsolete term",
          meta: { deprecated: true },
        },
        {
          id: "http://www.geneontology.org/formats/oboInOwl#hasDbXref",
          type: "PROPERTY",
          lbl: "database_cross_reference",
        },
      ],
    },
  ],
}

const mockMutagenesisDocument = {
  graphs: [
    {
      nodes: [
        {
          id: "http://purl.obolibrary.org/obo/DDMUMET_0000010",
          type: "CLASS",
          lbl: HOMOLOGOUS_RECOMBINATION,
        },
        {
          id: "http://purl.obolibrary.org/obo/DDMUMET_0000001",
          type: "CLASS",
          lbl: "mutagenesis method",
        },
      ],
    },
  ],
}

afterEach(() => {
  clearOntologyOptionsCache()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

test("getOntologyJsonUrl resolves URL from VITE_APP_ONTOLOGY_URL environment variable", () => {
  vi.stubEnv("VITE_APP_ONTOLOGY_URL", CUSTOM_BASE_URL)
  expect(getOntologyJsonUrl(OntologyFile.GENETIC_MODIFICATION)).toBe(
    `${CUSTOM_BASE_URL}/${OntologyFile.GENETIC_MODIFICATION}`,
  )
})

test("extractOntologyOptions extracts and sorts active CLASS labels excluding root and deprecated terms", () => {
  expect(extractOntologyOptions(mockGeneticModificationDocument)).toEqual([
    ENDOGENOUS_INSERTION,
    EXOGENOUS_INSERTION,
  ])
  expect(extractOntologyOptions({})).toEqual([])
})

test("fetchOntologyOptions resolves with sorted labels on 200 OK and returns Left on non-OK HTTP status", async () => {
  const url = getOntologyJsonUrl(OntologyFile.GENETIC_MODIFICATION)
  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockGeneticModificationDocument,
    } as Response)
    .mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response)

  const okResult = await fetchOntologyOptions(url)()
  expect(fetchSpy).toHaveBeenCalledWith(url)
  expect(okResult).toEqual(right([ENDOGENOUS_INSERTION, EXOGENOUS_INSERTION]))

  const errorResult = await fetchOntologyOptions(url)()
  expect(isLeft(errorResult)).toBe(true)
})

test("preloadOntologyOptions caches Promises per URL in Map and reuses cached instances", async () => {
  const geneticModificationUrl = getOntologyJsonUrl(
    OntologyFile.GENETIC_MODIFICATION,
  )
  const mutagenesisMethodUrl = getOntologyJsonUrl(
    OntologyFile.MUTAGENESIS_METHOD,
  )

  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockGeneticModificationDocument,
    } as Response)
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockMutagenesisDocument,
    } as Response)

  const geneticModificationPromise1 = preloadOntologyOptions(
    geneticModificationUrl,
  )
  const geneticModificationPromise2 = preloadOntologyOptions(
    geneticModificationUrl,
  )
  const mutagenesisMethodPromise = preloadOntologyOptions(mutagenesisMethodUrl)

  expect(geneticModificationPromise1).toBe(geneticModificationPromise2)
  expect(geneticModificationPromise1).not.toBe(mutagenesisMethodPromise)

  const [geneticModificationOptions, mutagenesisMethodOptions] =
    await Promise.all([geneticModificationPromise1, mutagenesisMethodPromise])

  expect(fetchSpy).toHaveBeenCalledTimes(2)
  expect(geneticModificationOptions).toEqual([
    ENDOGENOUS_INSERTION,
    EXOGENOUS_INSERTION,
  ])
  expect(mutagenesisMethodOptions).toEqual([HOMOLOGOUS_RECOMBINATION])
})
