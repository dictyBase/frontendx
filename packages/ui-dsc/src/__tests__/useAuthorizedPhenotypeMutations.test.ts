import { vi, test, expect, beforeEach, afterEach } from "vitest"
import { renderHook } from "@testing-library/react"
import { left, right } from "fp-ts/Either"
import { useLogto } from "@logto/react"
import {
  useAddStrainPhenotypeMutation,
  useUpdateStrainPhenotypeMutation,
} from "dicty-graphql-schema"
import {
  useAuthorizedAddStrainPhenotype,
  useAuthorizedUpdateStrainPhenotype,
  phenotypeUserInfoError,
  phenotypeAccessTokenError,
  addPhenotypeFailureError,
  updatePhenotypeFailureError,
} from "../catalog/useAuthorizedPhenotypeMutations"

vi.mock("@logto/react", () => ({
  useLogto: vi.fn(),
}))

vi.mock("dicty-graphql-schema", async () => {
  const actual = await vi.importActual<typeof import("dicty-graphql-schema")>(
    "dicty-graphql-schema",
  )
  return {
    ...actual,
    useAddStrainPhenotypeMutation: vi.fn(),
    useUpdateStrainPhenotypeMutation: vi.fn(),
  }
})

const STRAIN_ID = "DBS0350966"
const MOCK_TOKEN = "mock-access-token"
const MOCK_USER_EMAIL = "curator@dictybase.org"
const MOCK_RESOURCE = "https://content.dictybase.dev/api"
const ABOLISHED_SPORULATION = "abolished sporulation"
const DECREASED_SPORULATION = "decreased sporulation"

const mockGetAccessToken = vi.fn()
const mockFetchUserInfo = vi.fn()
const mockAddPhenotype = vi.fn()
const mockUpdatePhenotype = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()

  mockGetAccessToken.mockResolvedValue(MOCK_TOKEN)
  mockFetchUserInfo.mockResolvedValue({ email: MOCK_USER_EMAIL })
  mockAddPhenotype.mockResolvedValue({
    data: {
      addStrainPhenotype: { id: STRAIN_ID, label: "spaA-", phenotypes: [] },
    },
  })
  mockUpdatePhenotype.mockResolvedValue({
    data: {
      updateStrainPhenotype: { id: STRAIN_ID, label: "spaA-", phenotypes: [] },
    },
  })

  vi.mocked(useLogto).mockReturnValue({
    getAccessToken: mockGetAccessToken,
    fetchUserInfo: mockFetchUserInfo,
  } as unknown as ReturnType<typeof useLogto>)

  vi.mocked(useAddStrainPhenotypeMutation).mockReturnValue([
    mockAddPhenotype,
  ] as unknown as ReturnType<typeof useAddStrainPhenotypeMutation>)

  vi.mocked(useUpdateStrainPhenotypeMutation).mockReturnValue([
    mockUpdatePhenotype,
  ] as unknown as ReturnType<typeof useUpdateStrainPhenotypeMutation>)

  vi.stubEnv("VITE_APP_LOGTO_API_SECOND_RESOURCE", MOCK_RESOURCE)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

test("adds strain phenotype with authorized token and user email as created_by", async () => {
  const input = {
    phenotype: ABOLISHED_SPORULATION,
    environment: "on non-nutrient agar",
    assay: "fruiting body development",
    publication: "11084033",
    notes: "test note",
  }
  const { result } = renderHook(() => useAuthorizedAddStrainPhenotype())
  const addResult = await result.current(STRAIN_ID, input)()

  expect(addResult).toEqual(
    right({
      data: {
        addStrainPhenotype: { id: STRAIN_ID, label: "spaA-", phenotypes: [] },
      },
    }),
  )
  expect(mockFetchUserInfo).toHaveBeenCalled()
  expect(mockGetAccessToken).toHaveBeenCalledWith(MOCK_RESOURCE)
  expect(mockAddPhenotype).toHaveBeenCalledWith({
    variables: {
      strainId: STRAIN_ID,
      input: { ...input, created_by: MOCK_USER_EMAIL },
    },
    context: { headers: { Authorization: `Bearer ${MOCK_TOKEN}` } },
  })
})

test("returns phenotypeUserInfoError when fetchUserInfo rejects on add", async () => {
  mockFetchUserInfo.mockRejectedValueOnce(new Error("User info error"))

  const { result } = renderHook(() => useAuthorizedAddStrainPhenotype())
  const addResult = await result.current(STRAIN_ID, {
    phenotype: ABOLISHED_SPORULATION,
    publication: "11084033",
  })()

  expect(addResult).toEqual(left(phenotypeUserInfoError))
  expect(mockGetAccessToken).not.toHaveBeenCalled()
  expect(mockAddPhenotype).not.toHaveBeenCalled()
})

test("returns phenotypeUserInfoError when user info has no email on add", async () => {
  mockFetchUserInfo.mockResolvedValueOnce({ name: "Curator" })

  const { result } = renderHook(() => useAuthorizedAddStrainPhenotype())
  const addResult = await result.current(STRAIN_ID, {
    phenotype: ABOLISHED_SPORULATION,
    publication: "11084033",
  })()

  expect(addResult).toEqual(left(phenotypeUserInfoError))
  expect(mockGetAccessToken).not.toHaveBeenCalled()
  expect(mockAddPhenotype).not.toHaveBeenCalled()
})

test("returns phenotypeAccessTokenError when getAccessToken rejects on add", async () => {
  mockGetAccessToken.mockRejectedValueOnce(new Error("Token error"))

  const { result } = renderHook(() => useAuthorizedAddStrainPhenotype())
  const addResult = await result.current(STRAIN_ID, {
    phenotype: ABOLISHED_SPORULATION,
    publication: "11084033",
  })()

  expect(addResult).toEqual(left(phenotypeAccessTokenError))
  expect(mockAddPhenotype).not.toHaveBeenCalled()
})

test("returns addPhenotypeFailureError when add mutation rejects", async () => {
  mockAddPhenotype.mockRejectedValueOnce(new Error("GraphQL error"))

  const { result } = renderHook(() => useAuthorizedAddStrainPhenotype())
  const addResult = await result.current(STRAIN_ID, {
    phenotype: ABOLISHED_SPORULATION,
    publication: "11084033",
  })()

  expect(addResult).toEqual(left(addPhenotypeFailureError))
})

test("updates strain phenotype with authorized token, target, and payload", async () => {
  const target = {
    phenotype: ABOLISHED_SPORULATION,
    environment: "on non-nutrient agar",
    assay: "fruiting body development",
    publication: "11084033",
    notes: "original note",
  }
  const payload = {
    phenotype: DECREASED_SPORULATION,
    environment: "in submerged culture",
    assay: "confocal microscopy",
    publication: "11084033",
    notes: "updated note",
  }
  const { result } = renderHook(() => useAuthorizedUpdateStrainPhenotype())
  const updateResult = await result.current(STRAIN_ID, target, payload)()

  expect(updateResult).toEqual(
    right({
      data: {
        updateStrainPhenotype: {
          id: STRAIN_ID,
          label: "spaA-",
          phenotypes: [],
        },
      },
    }),
  )
  expect(mockGetAccessToken).toHaveBeenCalledWith(MOCK_RESOURCE)
  expect(mockUpdatePhenotype).toHaveBeenCalledWith({
    variables: { strainId: STRAIN_ID, target, payload },
    context: { headers: { Authorization: `Bearer ${MOCK_TOKEN}` } },
  })
})

test("returns phenotypeAccessTokenError when getAccessToken rejects on update", async () => {
  mockGetAccessToken.mockRejectedValueOnce(new Error("Token error"))

  const { result } = renderHook(() => useAuthorizedUpdateStrainPhenotype())
  const updateResult = await result.current(
    STRAIN_ID,
    { phenotype: ABOLISHED_SPORULATION, publication: "11084033" },
    { phenotype: DECREASED_SPORULATION },
  )()

  expect(updateResult).toEqual(left(phenotypeAccessTokenError))
  expect(mockUpdatePhenotype).not.toHaveBeenCalled()
})

test("returns updatePhenotypeFailureError when update mutation rejects", async () => {
  mockUpdatePhenotype.mockRejectedValueOnce(new Error("GraphQL error"))

  const { result } = renderHook(() => useAuthorizedUpdateStrainPhenotype())
  const updateResult = await result.current(
    STRAIN_ID,
    { phenotype: ABOLISHED_SPORULATION, publication: "11084033" },
    { phenotype: DECREASED_SPORULATION },
  )()

  expect(updateResult).toEqual(left(updatePhenotypeFailureError))
})
