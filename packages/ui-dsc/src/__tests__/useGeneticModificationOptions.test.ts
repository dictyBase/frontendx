import { vi, test, expect, afterEach } from "vitest"
import { isLeft, right } from "fp-ts/Either"
import {
  GENETIC_MODIFICATION_JSON_URL,
  extractGeneticModificationOptions,
  fetchGeneticModificationOptions,
  preloadGeneticModificationOptions,
  clearGeneticModificationOptionsCache,
} from "../catalog/useGeneticModificationOptions"

const ENDOGENOUS_INSERTION = "endogenous insertion"
const EXOGENOUS_INSERTION = "exogenous insertion"

const mockOboGraphDocument = {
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
          id: "http://www.geneontology.org/formats/oboInOwl#hasDbXref",
          type: "PROPERTY",
          lbl: "database_cross_reference",
        },
      ],
    },
  ],
}

afterEach(() => {
  clearGeneticModificationOptionsCache()
  vi.restoreAllMocks()
})

test("extractGeneticModificationOptions extracts and sorts CLASS labels excluding root term", () => {
  expect(extractGeneticModificationOptions(mockOboGraphDocument)).toEqual([
    ENDOGENOUS_INSERTION,
    EXOGENOUS_INSERTION,
  ])
  expect(extractGeneticModificationOptions({})).toEqual([])
})

test("fetchGeneticModificationOptions resolves with sorted labels on 200 OK", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: async () => mockOboGraphDocument,
  } as Response)

  const result = await fetchGeneticModificationOptions()()

  expect(fetchSpy).toHaveBeenCalledWith(GENETIC_MODIFICATION_JSON_URL)
  expect(result).toEqual(right([ENDOGENOUS_INSERTION, EXOGENOUS_INSERTION]))
})

test("fetchGeneticModificationOptions returns Left on non-OK HTTP status", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
    ok: false,
    status: 500,
  } as Response)

  const result = await fetchGeneticModificationOptions()()

  expect(isLeft(result)).toBe(true)
})

test("preloadGeneticModificationOptions caches and reuses the same Promise instance", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: async () => mockOboGraphDocument,
  } as Response)

  const firstPromise = preloadGeneticModificationOptions()
  const secondPromise = preloadGeneticModificationOptions()

  expect(firstPromise).toBe(secondPromise)

  const options = await firstPromise
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  expect(options).toEqual([ENDOGENOUS_INSERTION, EXOGENOUS_INSERTION])
})
