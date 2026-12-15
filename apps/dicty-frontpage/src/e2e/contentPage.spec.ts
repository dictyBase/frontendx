import { pipe } from "fp-ts/lib/function.js"
import { flatten as Aflatten, map as Amap } from "fp-ts/lib/Array.js"
import { test, expect } from "@dictybase/playwright-config"

const contentRoutes = [
  {
    name: "Explore",
    pages: [
      "Dicty Art",
      "Gallery",
      "Learn About Dicty",
      "Teaching Protocols",
      "Useful Links",
    ],
  },
  {
    name: "Research",
    pages: [
      "Techniques",
      "Anatomy Ontology",
      "Codon Bias Table",
      "Nomenclature Guidelines",
      "Phenotyping",
      "Axenic Strain History",
    ],
  },
  {
    name: "Community",
    pages: [
      "Cite Us",
      "Dicty Annual Conferences",
      "Dicty Email Forum",
      "Dicty Labs",
      "History",
      "Jobs",
      "Community Annotations",
    ],
  },
]

const toRouteObject = ({
  name,
  pages,
}: {
  name: string
  pages: Array<string>
}) =>
  pipe(
    pages,
    Amap((pageName) => ({ group: name, pageName })),
  )

const pages = pipe(
  contentRoutes,
  Amap((element) => toRouteObject(element)),
  Aflatten,
)

pipe(
  pages,
  Amap(({ group, pageName }) => {
    test(`${pageName} page is properly rendered`, async ({ page }) => {
      await page.goto("/")
      await page
        .getByRole("navigation")
        .getByText(group, { exact: true })
        .click()
      await page
        .getByRole("navigation")
        .getByRole("link", { name: pageName, exact: true })
        .click()
      const editor = page.locator("[data-lexical-editor]")
      await expect(editor).toBeAttached()
    })
  }),
)

test("The base route redirects unauthorized users to ./show", async ({
  page,
}) => {
  await page.goto("/research/techniques")
  await expect(page).toHaveURL("/research/techniques/show")
})
