import { vi, test, expect, beforeEach, afterEach } from "vitest"
import { renderHook } from "@testing-library/react"
import { left, right } from "fp-ts/Either"
import { none, some } from "fp-ts/Option"
import { useMutation } from "@apollo/client"
import { useLogto } from "@logto/react"
import type { Phenotype, Publication } from "dicty-graphql-schema"
import {
  useAuthorizedDeleteStrainPhenotype,
  toDeleteStrainPhenotypeInput,
  phenotypeDeleteAccessTokenError,
  phenotypeDeleteMissingPublicationError,
  phenotypeDeleteFailureError,
} from "../catalog/useAuthorizedDeleteStrainPhenotype"

vi.mock("@logto/react", () => ({
  useLogto: vi.fn(),
}))

vi.mock("@apollo/client", async () => {
  const actual =
    await vi.importActual<typeof import("@apollo/client")>("@apollo/client")
  return {
    ...actual,
    useMutation: vi.fn(),
  }
})

const STRAIN_ID = "DBS0236123"
const MOCK_TOKEN = "mock-access-token"
const MOCK_RESOURCE = "https://content.dictybase.dev/api"
const PHENOTYPE_NAME = "abolished sporulation"
const PHENOTYPE_NOTE = "no spores formed"
const PHENOTYPE_ASSAY = "fruiting body development"
const PHENOTYPE_ENVIRONMENT = "on nitrocellulose filters"
const PUBLICATION_ID = "11084033"

const mockPhenotype: Phenotype = {
  phenotype: PHENOTYPE_NAME,
  note: PHENOTYPE_NOTE,
  assay: PHENOTYPE_ASSAY,
  environment: PHENOTYPE_ENVIRONMENT,
  publication: {
    id: PUBLICATION_ID,
    title: "Test publication",
  } as Publication,
}

const mockGetAccessToken = vi.fn()
const mockDeleteStrainPhenotype = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()

  mockGetAccessToken.mockResolvedValue(MOCK_TOKEN)
  mockDeleteStrainPhenotype.mockResolvedValue({
    data: { deleteStrainPhenotype: { success: true } },
  })

  vi.mocked(useLogto).mockReturnValue({
    getAccessToken: mockGetAccessToken,
  } as unknown as ReturnType<typeof useLogto>)

  vi.mocked(useMutation).mockReturnValue([
    mockDeleteStrainPhenotype,
  ] as unknown as ReturnType<typeof useMutation>)

  vi.stubEnv("VITE_APP_LOGTO_API_SECOND_RESOURCE", MOCK_RESOURCE)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

test("toDeleteStrainPhenotypeInput converts phenotype with publication to mutation input", () => {
  expect(toDeleteStrainPhenotypeInput(mockPhenotype)).toEqual(
    some({
      phenotype: PHENOTYPE_NAME,
      publication: PUBLICATION_ID,
      assay: PHENOTYPE_ASSAY,
      environment: PHENOTYPE_ENVIRONMENT,
      notes: PHENOTYPE_NOTE,
    }),
  )
})

test("toDeleteStrainPhenotypeInput returns none when publication is missing", () => {
  expect(
    toDeleteStrainPhenotypeInput({
      phenotype: PHENOTYPE_NAME,
      publication: undefined,
    }),
  ).toEqual(none)
})

test("deletes strain phenotype with authorized token and mapped input", async () => {
  const { result } = renderHook(() => useAuthorizedDeleteStrainPhenotype())
  const deleteResult = await result.current(STRAIN_ID, mockPhenotype)()

  expect(deleteResult).toEqual(
    right({
      data: { deleteStrainPhenotype: { success: true } },
    }),
  )
  expect(mockGetAccessToken).toHaveBeenCalledWith(MOCK_RESOURCE)
  expect(mockDeleteStrainPhenotype).toHaveBeenCalledWith({
    variables: {
      strainId: STRAIN_ID,
      input: {
        phenotype: PHENOTYPE_NAME,
        publication: PUBLICATION_ID,
        assay: PHENOTYPE_ASSAY,
        environment: PHENOTYPE_ENVIRONMENT,
        notes: PHENOTYPE_NOTE,
      },
    },
    context: { headers: { Authorization: `Bearer ${MOCK_TOKEN}` } },
  })
})

test("returns phenotypeDeleteMissingPublicationError when publication is missing", async () => {
  const { result } = renderHook(() => useAuthorizedDeleteStrainPhenotype())
  const deleteResult = await result.current(STRAIN_ID, {
    phenotype: PHENOTYPE_NAME,
    publication: undefined,
  })()

  expect(deleteResult).toEqual(left(phenotypeDeleteMissingPublicationError))
  expect(mockGetAccessToken).not.toHaveBeenCalled()
  expect(mockDeleteStrainPhenotype).not.toHaveBeenCalled()
})

test("returns phenotypeDeleteAccessTokenError when getAccessToken rejects", async () => {
  mockGetAccessToken.mockRejectedValueOnce(new Error("Token error"))

  const { result } = renderHook(() => useAuthorizedDeleteStrainPhenotype())
  const deleteResult = await result.current(STRAIN_ID, mockPhenotype)()

  expect(deleteResult).toEqual(left(phenotypeDeleteAccessTokenError))
  expect(mockDeleteStrainPhenotype).not.toHaveBeenCalled()
})

test("returns phenotypeDeleteFailureError when mutation rejects", async () => {
  mockDeleteStrainPhenotype.mockRejectedValueOnce(new Error("GraphQL error"))

  const { result } = renderHook(() => useAuthorizedDeleteStrainPhenotype())
  const deleteResult = await result.current(STRAIN_ID, mockPhenotype)()

  expect(deleteResult).toEqual(left(phenotypeDeleteFailureError))
})
