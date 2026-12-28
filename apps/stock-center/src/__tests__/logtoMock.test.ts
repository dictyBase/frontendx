import { test, expect, vi, afterEach, afterAll, beforeAll } from "vitest"
import { setupServer } from "msw/node"
import {
  MOCK_ACCESS_TOKEN,
  MOCK_REFRESH_TOKEN,
  MOCK_SCOPE,
  createLogtoHandlers,
  createMockIdToken,
  getStorageKey,
  isMockAuthEnabled,
  mockUserInfo,
  seedMockLogtoSession,
  type MockLogtoConfig,
} from "../mocks/logto"

const TEST_ENDPOINT = "https://logto.example.test"
const TEST_CONFIG: MockLogtoConfig = {
  endpoint: TEST_ENDPOINT,
  appId: "test-app-id",
  firstResource: "https://user.example.test/api",
  secondResource: "https://content.example.test/api",
}

const server = setupServer(...createLogtoHandlers(TEST_ENDPOINT))

beforeAll(() => {
  server.listen()
})

afterEach(() => {
  server.resetHandlers()
  localStorage.clear()
  vi.unstubAllEnvs()
})

afterAll(() => {
  server.close()
})

test("createMockIdToken returns a three-segment JWT with content-admin claims", () => {
  const nowSeconds = 1_700_000_000
  const token = createMockIdToken(TEST_CONFIG, nowSeconds)
  const segments = token.split(".")

  expect(segments).toHaveLength(3)

  const decodedPayload = JSON.parse(
    atob(segments[1].replaceAll("-", "+").replaceAll("_", "/")),
  )
  expect(decodedPayload).toMatchObject({
    iss: `${TEST_ENDPOINT}/oidc`,
    sub: mockUserInfo.sub,
    aud: TEST_CONFIG.appId,
    iat: nowSeconds,
    name: mockUserInfo.name,
    email: mockUserInfo.email,
    roles: ["content-admin"],
  })
  expect(decodedPayload.exp).toBeGreaterThan(nowSeconds)
})

test("seedMockLogtoSession writes idToken, refreshToken, and resource access tokens to localStorage", () => {
  seedMockLogtoSession(TEST_CONFIG)

  const storedIdToken = localStorage.getItem(
    getStorageKey(TEST_CONFIG.appId, "idToken"),
  )
  const storedRefreshToken = localStorage.getItem(
    getStorageKey(TEST_CONFIG.appId, "refreshToken"),
  )
  const storedAccessTokenRaw = localStorage.getItem(
    getStorageKey(TEST_CONFIG.appId, "accessToken"),
  )

  expect(storedIdToken).toBeTruthy()
  expect(storedRefreshToken).toBe(MOCK_REFRESH_TOKEN)
  expect(storedAccessTokenRaw).toBeTruthy()

  const accessTokenMap = JSON.parse(storedAccessTokenRaw as string)
  expect(accessTokenMap["@"]).toMatchObject({
    token: MOCK_ACCESS_TOKEN,
    scope: MOCK_SCOPE,
  })
  expect(accessTokenMap[`@${TEST_CONFIG.firstResource}`]).toMatchObject({
    token: MOCK_ACCESS_TOKEN,
    scope: MOCK_SCOPE,
  })
  expect(accessTokenMap[`@${TEST_CONFIG.secondResource}`]).toMatchObject({
    token: MOCK_ACCESS_TOKEN,
    scope: MOCK_SCOPE,
  })
})

test("isMockAuthEnabled returns true only when VITE_MOCK_AUTH is set to true", () => {
  vi.stubEnv("VITE_MOCK_AUTH", "true")
  expect(isMockAuthEnabled()).toBe(true)

  vi.stubEnv("VITE_MOCK_AUTH", "false")
  expect(isMockAuthEnabled()).toBe(false)

  vi.stubEnv("VITE_MOCK_AUTH", undefined)
  expect(isMockAuthEnabled()).toBe(false)
})

test("createLogtoHandlers serves OIDC discovery metadata", async () => {
  const response = await fetch(
    `${TEST_ENDPOINT}/oidc/.well-known/openid-configuration`,
  )
  const data = await response.json()

  expect(response.status).toBe(200)
  expect(data).toMatchObject({
    issuer: `${TEST_ENDPOINT}/oidc`,
    userinfo_endpoint: `${TEST_ENDPOINT}/oidc/me`,
    token_endpoint: `${TEST_ENDPOINT}/oidc/token`,
    revocation_endpoint: `${TEST_ENDPOINT}/oidc/token/revocation`,
  })
})

test("createLogtoHandlers serves userinfo with content-admin role", async () => {
  const response = await fetch(`${TEST_ENDPOINT}/oidc/me`, {
    headers: { Authorization: `Bearer ${MOCK_ACCESS_TOKEN}` },
  })
  const data = await response.json()

  expect(response.status).toBe(200)
  expect(data).toEqual(mockUserInfo)
  expect(data.roles).toContain("content-admin")
})

test("createLogtoHandlers serves token and revocation endpoints", async () => {
  const tokenResponse = await fetch(`${TEST_ENDPOINT}/oidc/token`, {
    method: "POST",
  })
  const tokenData = await tokenResponse.json()

  expect(tokenResponse.status).toBe(200)
  expect(tokenData).toMatchObject({
    access_token: MOCK_ACCESS_TOKEN,
    refresh_token: MOCK_REFRESH_TOKEN,
    token_type: "Bearer",
    scope: MOCK_SCOPE,
  })

  const revocationResponse = await fetch(
    `${TEST_ENDPOINT}/oidc/token/revocation`,
    { method: "POST" },
  )
  expect(revocationResponse.status).toBe(200)
})
