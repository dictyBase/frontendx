import { http, HttpResponse } from "msw"
import { pipe } from "fp-ts/function"
import {
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
} from "fp-ts/Option"

const MOCK_ACCESS_TOKEN = "mock-access-token"
const MOCK_REFRESH_TOKEN = "mock-refresh-token"
const MOCK_SCOPE =
  "openid offline_access profile email phone custom_data identities write:content edit:content delete:content roles"
const ONE_YEAR_IN_SECONDS = 31_536_000
const MILLISECONDS_PER_SECOND = 1000
const DEFAULT_LOGTO_ENDPOINT = "https://logto.dictybase.dev"
const DEFAULT_LOGTO_APP_ID = "mock-logto-app-id"
const DEFAULT_FIRST_RESOURCE = "https://user.dictybase.dev/api"
const DEFAULT_SECOND_RESOURCE = "https://content.dictybase.dev/api"

type MockLogtoUserInfo = {
  sub: string
  name: string
  username: string
  email: string
  email_verified: boolean
  roles: Array<string>
}

type MockAccessTokenEntry = {
  token: string
  scope: string
  expiresAt: number
}

type MockLogtoConfig = {
  endpoint: string
  appId: string
  firstResource: string
  secondResource: string
}

const mockUserInfo: MockLogtoUserInfo = {
  sub: "mock-content-admin",
  name: "Dicty Curator",
  username: "curator",
  email: "dictybase@northwestern.edu",
  email_verified: true,
  roles: ["content-admin"],
}

/**
 * Resolves an optional environment variable with a fallback default value.
 *
 * @param value - Optional environment variable string.
 * @param fallback - Value used when `value` is nullish.
 * @returns The resolved non-nullish string.
 */
const resolveEnvironment = (
  value: string | undefined,
  fallback: string,
): string =>
  pipe(
    value,
    OfromNullable,
    OgetOrElse(() => fallback),
  )

/**
 * Reads the active Logto environment configuration for mock auth helpers.
 *
 * @returns Normalized Logto endpoint, appId, and API resource URIs.
 */
const getMockLogtoConfig = (): MockLogtoConfig => ({
  endpoint: resolveEnvironment(
    import.meta.env.VITE_LOGTO_ENDPOINT,
    DEFAULT_LOGTO_ENDPOINT,
  ),
  appId: resolveEnvironment(
    import.meta.env.VITE_LOGTO_APPID,
    DEFAULT_LOGTO_APP_ID,
  ),
  firstResource: resolveEnvironment(
    import.meta.env.VITE_APP_LOGTO_API_FIRST_RESOURCE,
    DEFAULT_FIRST_RESOURCE,
  ),
  secondResource: resolveEnvironment(
    import.meta.env.VITE_APP_LOGTO_API_SECOND_RESOURCE,
    DEFAULT_SECOND_RESOURCE,
  ),
})

/**
 * Encodes a JSON-serializable object into an unpadded base64url string.
 *
 * @param value - Object to serialize and encode.
 * @returns Base64url-encoded JSON string.
 */
const toBase64Url = (value: object): string =>
  btoa(JSON.stringify(value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "")

/**
 * Builds an unsigned mock JWT ID token containing `content-admin` claims
 * compatible with `@logto/browser` token decoding.
 *
 * @param config - Logto endpoint and appId configuration.
 * @param nowSeconds - Current epoch timestamp in seconds.
 * @returns Serialized three-segment JWT string.
 */
const createMockIdToken = (
  config: MockLogtoConfig = getMockLogtoConfig(),
  nowSeconds: number = Math.floor(Date.now() / MILLISECONDS_PER_SECOND),
): string => {
  const header = toBase64Url({ alg: "none", typ: "JWT" })
  const payload = toBase64Url({
    iss: `${config.endpoint}/oidc`,
    sub: mockUserInfo.sub,
    aud: config.appId,
    exp: nowSeconds + ONE_YEAR_IN_SECONDS,
    iat: nowSeconds,
    name: mockUserInfo.name,
    username: mockUserInfo.username,
    email: mockUserInfo.email,
    roles: mockUserInfo.roles,
  })
  return `${header}.${payload}.mock-signature`
}

/**
 * Computes the `localStorage` key format used by `@logto/browser`.
 *
 * @param appId - Logto application ID.
 * @param item - Storage item suffix (e.g., `"idToken"`, `"accessToken"`).
 * @returns Prefixed localStorage key string.
 */
const getStorageKey = (appId: string, item: string): string =>
  `logto:${appId}:${item}`

/**
 * Creates an access token cache entry in the shape expected by `@logto/client`.
 *
 * @param expiresAt - Expiration epoch timestamp in seconds.
 * @returns Access token cache entry object.
 */
const buildAccessTokenEntry = (expiresAt: number): MockAccessTokenEntry => ({
  token: MOCK_ACCESS_TOKEN,
  scope: MOCK_SCOPE,
  expiresAt,
})

/**
 * Seeds browser `localStorage` with a valid Logto session so `@logto/react`
 * reports the user as authenticated on startup when mock auth is enabled.
 *
 * @param config - Optional Logto config override (defaults to Vite env values).
 * @returns Nothing.
 */
const seedMockLogtoSession = (
  config: MockLogtoConfig = getMockLogtoConfig(),
): void => {
  const nowSeconds = Math.floor(Date.now() / MILLISECONDS_PER_SECOND)
  const expiresAt = nowSeconds + ONE_YEAR_IN_SECONDS
  const tokenEntry = buildAccessTokenEntry(expiresAt)
  const accessTokenMap: Record<string, MockAccessTokenEntry> = {
    "@": tokenEntry,
    [`@${config.firstResource}`]: tokenEntry,
    [`@${config.secondResource}`]: tokenEntry,
  }

  localStorage.setItem(
    getStorageKey(config.appId, "idToken"),
    createMockIdToken(config, nowSeconds),
  )
  localStorage.setItem(
    getStorageKey(config.appId, "refreshToken"),
    MOCK_REFRESH_TOKEN,
  )
  localStorage.setItem(
    getStorageKey(config.appId, "accessToken"),
    JSON.stringify(accessTokenMap),
  )
}

/**
 * Builds MSW request handlers for the Logto OIDC discovery, userinfo, token,
 * and revocation endpoints so `useLogto`, `useAuthorization`, and authorized
 * mutations succeed with `content-admin` permissions in mock mode.
 *
 * @param endpoint - Logto base URL (defaults to `VITE_LOGTO_ENDPOINT`).
 * @returns Array of MSW HTTP request handlers for Logto endpoints.
 */
const createLogtoHandlers = (
  endpoint: string = getMockLogtoConfig().endpoint,
) => [
  http.get(`${endpoint}/oidc/.well-known/openid-configuration`, () =>
    HttpResponse.json({
      issuer: `${endpoint}/oidc`,
      authorization_endpoint: `${endpoint}/oidc/auth`,
      token_endpoint: `${endpoint}/oidc/token`,
      userinfo_endpoint: `${endpoint}/oidc/me`,
      jwks_uri: `${endpoint}/oidc/jwks`,
      end_session_endpoint: `${endpoint}/oidc/session/end`,
      revocation_endpoint: `${endpoint}/oidc/token/revocation`,
    }),
  ),
  http.get(`${endpoint}/oidc/me`, () => HttpResponse.json(mockUserInfo)),
  http.post(`${endpoint}/oidc/token`, () =>
    HttpResponse.json({
      access_token: MOCK_ACCESS_TOKEN,
      refresh_token: MOCK_REFRESH_TOKEN,
      token_type: "Bearer",
      expires_in: ONE_YEAR_IN_SECONDS,
      scope: MOCK_SCOPE,
    }),
  ),
  http.post(
    `${endpoint}/oidc/token/revocation`,
    () => new HttpResponse(undefined, { status: 200 }),
  ),
]

const logtoHandlers = createLogtoHandlers()

/**
 * Checks whether mock Logto authentication should be auto-seeded at startup.
 * Controlled via `VITE_MOCK_AUTH="true"` so unauthenticated E2E suites remain
 * unaffected while mock dev mode can edit content.
 *
 * @returns `true` when `VITE_MOCK_AUTH` is `"true"`, otherwise `false`.
 */
const isMockAuthEnabled = (): boolean =>
  resolveEnvironment(import.meta.env.VITE_MOCK_AUTH, "false") === "true"

export {
  MOCK_ACCESS_TOKEN,
  MOCK_REFRESH_TOKEN,
  MOCK_SCOPE,
  createLogtoHandlers,
  createMockIdToken,
  getMockLogtoConfig,
  getStorageKey,
  isMockAuthEnabled,
  logtoHandlers,
  mockUserInfo,
  seedMockLogtoSession,
}
export type { MockAccessTokenEntry, MockLogtoConfig, MockLogtoUserInfo }
