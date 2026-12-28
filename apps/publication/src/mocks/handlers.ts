import { http, HttpResponse } from "msw"
import { match } from "ts-pattern"
import { mockPublicationQuery } from "dicty-graphql-schema/dist/mocks"
import { EXPECTED_PUBLICATION } from "../e2e/utils/expectedData"
import { data as fallbackPublicationData } from "./mockdata"

const MOCK_STORAGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'

/**
 * Resolves a mock publication record for a given publication ID.
 *
 * @param id - Requested PubMed/publication identifier.
 * @returns Mock publication object matching the GraphQL `Publication` selection.
 */
const resolveMockPublication = (id: string) =>
  match(id)
    .with(EXPECTED_PUBLICATION.id, () => ({
      __typename: "Publication" as const,
      ...EXPECTED_PUBLICATION,
    }))
    .otherwise(() => ({
      __typename: "Publication" as const,
      ...fallbackPublicationData.publication,
      id,
    }))

const handlers = [
  http.get(
    "https://storage.dictybase.dev/*",
    () =>
      new HttpResponse(MOCK_STORAGE_SVG, {
        status: 200,
        headers: { "Content-Type": "image/svg+xml" },
      }),
  ),
  mockPublicationQuery(({ variables }) =>
    HttpResponse.json({
      data: { publication: resolveMockPublication(variables.id) },
    }),
  ),
]

export { handlers, resolveMockPublication }
