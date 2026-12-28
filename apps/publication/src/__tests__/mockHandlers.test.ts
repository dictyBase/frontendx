import { test, expect, beforeAll, afterEach, afterAll } from "vitest"
import { setupServer } from "msw/node"
import { handlers, resolveMockPublication } from "../mocks/handlers"
import { EXPECTED_PUBLICATION } from "../e2e/utils/expectedData"

const GRAPHQL_ENDPOINT = "https://graphql.dictybase.dev/graphql"
const server = setupServer(...handlers)

beforeAll(() => {
  server.listen()
})

afterEach(() => {
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})

test("resolveMockPublication returns EXPECTED_PUBLICATION for its ID", () => {
  const result = resolveMockPublication(EXPECTED_PUBLICATION.id)
  expect(result).toMatchObject({
    __typename: "Publication",
    id: EXPECTED_PUBLICATION.id,
    title: EXPECTED_PUBLICATION.title,
    abstract: EXPECTED_PUBLICATION.abstract,
  })
})

test("resolveMockPublication returns fallback publication with requested ID for unknown IDs", () => {
  const result = resolveMockPublication("99999999")
  expect(result).toMatchObject({
    __typename: "Publication",
    id: "99999999",
  })
})

test("MSW Publication query handler returns mocked publication data", async () => {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      operationName: "Publication",
      query:
        "query Publication($id: ID!) { publication(id: $id) { id title } }",
      variables: { id: EXPECTED_PUBLICATION.id },
    }),
  })
  const payload = await response.json()

  expect(response.status).toBe(200)
  expect(payload.data.publication).toMatchObject({
    id: EXPECTED_PUBLICATION.id,
    title: EXPECTED_PUBLICATION.title,
  })
})
