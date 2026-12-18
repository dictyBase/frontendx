import { vi, test, expect, beforeEach } from "vitest"
import { renderHook } from "@testing-library/react"
import { isRight, left as Eleft } from "fp-ts/Either"
import {
  useAuthorizedCreateStrain,
  createUserInfoError,
  createAccessTokenError,
  createFailureError,
} from "../catalog/useAuthorizedCreateStrain"

const mockGetAccessToken = vi.fn()
const mockFetchUserInfo = vi.fn()
const mockCreateStrain = vi.fn()
const CURATOR_EMAIL = "curator@dictybase.org"
const SPECIES_NAME = "Dictyostelium discoideum"
const STRAIN_ID = "DBS0350999"

vi.mock("@logto/react", () => ({
  useLogto: () => ({
    getAccessToken: mockGetAccessToken,
    fetchUserInfo: mockFetchUserInfo,
  }),
}))

vi.mock("dicty-graphql-schema", async () => {
  const actual = await vi.importActual<typeof import("dicty-graphql-schema")>(
    "dicty-graphql-schema",
  )
  return {
    ...actual,
    useCreateStrainMutation: () => [mockCreateStrain],
  }
})

beforeEach(() => {
  vi.clearAllMocks()
})

test("successfully creates a strain with user email and bearer token", async () => {
  mockFetchUserInfo.mockResolvedValue({ email: CURATOR_EMAIL })
  mockGetAccessToken.mockResolvedValue("mock-jwt-token")
  mockCreateStrain.mockResolvedValue({
    data: {
      createStrain: {
        id: STRAIN_ID,
        created_by: { id: "1" },
      },
    },
  })

  const { result } = renderHook(() => useAuthorizedCreateStrain())
  const outcome = await result.current({
    label: "regA-",
    systematic_name: STRAIN_ID,
    species: SPECIES_NAME,
    in_stock: true,
    summary: "regA null mutant",
  })()

  expect(isRight(outcome)).toBe(true)
  expect(mockCreateStrain).toHaveBeenCalledWith({
    variables: {
      input: {
        label: "regA-",
        systematic_name: STRAIN_ID,
        species: SPECIES_NAME,
        in_stock: true,
        summary: "regA null mutant",
        depositor: CURATOR_EMAIL,
        created_by: CURATOR_EMAIL,
        updated_by: CURATOR_EMAIL,
      },
    },
    context: {
      headers: {
        Authorization: "Bearer mock-jwt-token",
      },
    },
  })
})

test("returns createUserInfoError when fetchUserInfo fails", async () => {
  mockFetchUserInfo.mockRejectedValue(new Error("user info error"))

  const { result } = renderHook(() => useAuthorizedCreateStrain())
  const outcome = await result.current({
    label: "regA-",
    systematic_name: STRAIN_ID,
    species: SPECIES_NAME,
    in_stock: true,
  })()

  expect(outcome).toEqual(Eleft(createUserInfoError))
})

test("returns createAccessTokenError when getAccessToken fails", async () => {
  mockFetchUserInfo.mockResolvedValue({ email: CURATOR_EMAIL })
  mockGetAccessToken.mockRejectedValue(new Error("token error"))

  const { result } = renderHook(() => useAuthorizedCreateStrain())
  const outcome = await result.current({
    label: "regA-",
    systematic_name: STRAIN_ID,
    species: SPECIES_NAME,
    in_stock: true,
  })()

  expect(outcome).toEqual(Eleft(createAccessTokenError))
})

test("returns createFailureError when createStrain mutation rejects", async () => {
  mockFetchUserInfo.mockResolvedValue({ email: CURATOR_EMAIL })
  mockGetAccessToken.mockResolvedValue("mock-jwt-token")
  mockCreateStrain.mockRejectedValue(new Error("GraphQL error"))

  const { result } = renderHook(() => useAuthorizedCreateStrain())
  const outcome = await result.current({
    label: "regA-",
    systematic_name: STRAIN_ID,
    species: SPECIES_NAME,
    in_stock: true,
  })()

  expect(outcome).toEqual(Eleft(createFailureError))
})
