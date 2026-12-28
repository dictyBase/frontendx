import { http, HttpResponse, passthrough } from "msw"
import { BrowserLevel } from "browser-level"
import {
  mockListContentByNamespaceQuery,
  mockCreateContentMutation,
  mockContentBySlugQuery,
  mockUpdateContentMutation,
  mockDeleteContentMutation,
  mockListOrganismsQuery,
  Content,
} from "dicty-graphql-schema/dist/mocks"
import { formatISO } from "date-fns"
import { pipe } from "fp-ts/function"
import { startsWith as SstartsWith } from "fp-ts/string"
import { filter as Afilter, isNonEmpty } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import {
  fromNullable as OfromNullable,
  getOrElse as OgetOrElse,
} from "fp-ts/Option"
import { NAMESPACE } from "../common/constants/namespace"
import { superuserProperties } from "../common/data/superuser"
import { generateMockNews } from "./generateMockNews"
import { mockContentA } from "./mockContent"
import { MOCK_PAPERS_XML } from "./mockPapersXml"

let databaseInstance: BrowserLevel<string, Content> | undefined

/**
 * Lazily creates the `BrowserLevel` IndexedDB store on first request so
 * importing the module in non-IndexedDB environments (e.g. Vitest jsdom)
 * does not trigger an unhandled open error.
 *
 * @returns The singleton `BrowserLevel` database instance.
 */
const getDatabase = (): BrowserLevel<string, Content> => {
  if (!databaseInstance) {
    databaseInstance = new BrowserLevel<string, Content>(NAMESPACE, {
      valueEncoding: "json",
    })
  }
  return databaseInstance
}

const errorMessage = "Internal Server Error"
const DEFAULT_NEWS_COUNT = 5
const defaultMockNews = generateMockNews(DEFAULT_NEWS_COUNT)

const mockUser = {
  __typename: "User" as const,
  id: superuserProperties.id,
  email: superuserProperties.email,
  first_name: superuserProperties.first_name,
  last_name: superuserProperties.last_name,
}

/**
 * Builds a fallback `Content` object for any non-news CMS page slug so
 * editable pages render without hitting a live GraphQL backend.
 *
 * @param slug - Requested content slug (e.g. `"frontpage-techniques"`).
 * @returns Mock `Content` payload compatible with `ContentBySlugQuery`.
 */
const buildMockPageContent = (slug: string) => ({
  __typename: "Content" as const,
  id: slug,
  name: slug,
  slug,
  content: mockContentA,
  created_at: "2023-11-17T00:00:00.000Z",
  updated_at: "2023-11-17T00:00:00.000Z",
  created_by: mockUser,
  updated_by: mockUser,
})

const mockOrganisms = [
  {
    __typename: "Organism" as const,
    taxon_id: "44689",
    scientific_name: "Dictyostelium discoideum",
    citations: [
      {
        __typename: "Citation" as const,
        authors: "Eichinger et. al, 2005",
        pubmed_id: "15875012",
        title: "The genome of the social amoeba Dictyostelium discoideum.",
        journal: "Nature 435(7038): 43-57.",
      },
    ],
    downloads: [
      {
        __typename: "Download" as const,
        title: "Gene Information",
        items: [
          {
            __typename: "DownloadItem" as const,
            title:
              "dictyBase ID, gene names, synonyms, and gene products (Updated monthly)",
            url: "https://betastorage.dictybase.org/downloads/44689/gene-information/gene_information.txt",
          },
        ],
      },
    ],
  },
]

/**
 * Resolves a news item by slug from IndexedDB (`database`) or falls back to
 * `defaultMockNews` so news detail routes render even on a fresh browser state.
 *
 * @param slug - Requested news content slug.
 * @returns Matching `Content` item or `undefined`.
 */
const findNewsBySlug = async (slug: string) => {
  const allNews = await getDatabase().values().all()
  return pipe(
    allNews.find((content) => content.slug === slug),
    OfromNullable,
    OgetOrElse(() => defaultMockNews.find((content) => content.slug === slug)),
  )
}

const STATUS_SUMMARY_URL =
  "https://raw.githubusercontent.com/dictybase-docker/uptime/master/history/summary.json"

const mockStatusSummary = [
  {
    name: "dictyBase",
    url: "https://dictybase.dev",
    icon: "",
    slug: "dictybase",
    status: "up",
    uptime: "99.9%",
    uptimeDay: "100%",
    uptimeWeek: "100%",
    uptimeMonth: "99.9%",
    uptimeYear: "99.9%",
    time: 100,
    timeDay: 100,
    timeWeek: 100,
    timeMonth: 100,
    timeYear: 100,
    dailyMinutesDown: {},
  },
]

const MOCK_STORAGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'

const handlers = [
  http.get(
    "https://storage.dictybase.dev/*",
    () =>
      new HttpResponse(MOCK_STORAGE_SVG, {
        status: 200,
        headers: { "Content-Type": "image/svg+xml" },
      }),
  ),
  http.get(STATUS_SUMMARY_URL, () => HttpResponse.json(mockStatusSummary)),
  http.get(
    "https://pubmed.ncbi.nlm.nih.gov/rss/search/*",
    () =>
      new HttpResponse(MOCK_PAPERS_XML, {
        status: 200,
        headers: { "Content-Type": "application/rss+xml" },
      }),
  ),
  mockCreateContentMutation(async ({ variables }) => {
    const { name, content, namespace, created_by } = variables.input
    if (namespace !== "news") return passthrough()
    const contentAdmin = { ...superuserProperties, email: created_by }
    const now = formatISO(new Date())
    try {
      const database = getDatabase()
      await database.put(name, {
        __typename: "Content",
        id: name,
        name,
        namespace,
        slug: `${namespace}-${name}`,
        content,
        created_by: contentAdmin,
        updated_by: contentAdmin,
        created_at: now,
        updated_at: now,
      })
      const created = await database.get(name)
      return HttpResponse.json({ data: { createContent: created } })
    } catch {
      return HttpResponse.json(
        { errors: [{ message: errorMessage }] },
        { status: 500 },
      )
    }
  }),
  mockContentBySlugQuery(async ({ variables }) => {
    const { slug } = variables
    const isNewsNamespace = pipe(slug, SstartsWith("news"))
    if (!isNewsNamespace) {
      return HttpResponse.json({
        data: { contentBySlug: buildMockPageContent(slug) },
      })
    }
    try {
      const contentBySlug = await findNewsBySlug(slug)
      if (!contentBySlug)
        return HttpResponse.json(
          { errors: [{ message: "Content not found" }] },
          { status: 404 },
        )
      return HttpResponse.json({ data: { contentBySlug } })
    } catch {
      return HttpResponse.json(
        { errors: [{ message: errorMessage }] },
        { status: 500 },
      )
    }
  }),
  mockUpdateContentMutation(async ({ variables }) => {
    const { id, content, updated_by } = variables.input
    try {
      const database = getDatabase()
      const existingContent = await database.get(id)
      await database.put(id, {
        ...existingContent,
        content,
        updated_by: { ...superuserProperties, email: updated_by },
        updated_at: formatISO(new Date()),
      })
      const updateContent = await database.get(id)
      return HttpResponse.json({ data: { updateContent } })
    } catch {
      return passthrough()
    }
  }),
  mockDeleteContentMutation(async ({ variables }) => {
    const { id } = variables
    try {
      await getDatabase().del(id)
      return HttpResponse.json({ data: { deleteContent: { success: true } } })
    } catch {
      return HttpResponse.json(
        { errors: [{ message: errorMessage }] },
        { status: 500 },
      )
    }
  }),
  mockListContentByNamespaceQuery(async () => {
    const listContentByNamespace = await getDatabase().values().all()
    const storedNews = pipe(
      listContentByNamespace,
      Afilter(({ namespace }) => namespace === "news"),
    )
    const newsContent = pipe(
      isNonEmpty(storedNews),
      Bmatch(
        () => defaultMockNews,
        () => storedNews,
      ),
    )
    return HttpResponse.json({ data: { listContentByNamespace: newsContent } })
  }),
  mockListOrganismsQuery(() =>
    HttpResponse.json({ data: { listOrganisms: mockOrganisms } }),
  ),
]

export { handlers, buildMockPageContent, defaultMockNews, mockOrganisms }
