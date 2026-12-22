import { render, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { Provider, createStore } from "jotai"
import { MockedProvider } from "@apollo/client/testing"
import { createTheme } from "@mui/material/styles"
import { indigo } from "@mui/material/colors"
import { vi, test, expect, beforeEach } from "vitest"
import { pipe } from "fp-ts/function"
import { reduceWithIndex as AreduceWithIndex } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import {
  ListStockSuggestionsDocument,
  StockEntityType,
  StockSearchFieldEnum,
} from "dicty-graphql-schema"
import { dictyThemeV5, nordicThemeV5 } from "@dictybase/ui-common"
import type { UserWithRoles } from "@dictybase/auth-mui5"
import {
  DscNavbar,
  authButtonSx,
  createNavbarItems,
} from "../components/DscNavbar"
import { cartAtom } from "../cartState"
import { QUERY_LIMIT } from "../features/NewHome/types"
import type { StrainCartItem } from "../types"

const navigateMock = vi.fn()

const useAuthorizationMock = vi.hoisted(() =>
  vi.fn<
    () => {
      isAuthenticated: boolean
      isAuthorized: boolean
      isLoading: boolean
      user: UserWithRoles | undefined
    }
  >(() => ({
    isAuthenticated: false,
    isAuthorized: false,
    isLoading: false,
    user: undefined,
  })),
)

vi.mock("@dictybase/auth-mui5", async () => {
  const original = await vi.importActual<typeof import("@dictybase/auth-mui5")>(
    "@dictybase/auth-mui5",
  )
  return {
    ...original,
    useAuthorization: useAuthorizationMock,
  }
})

vi.mock("react-router-dom", async () => {
  const original =
    await vi.importActual<typeof import("react-router-dom")>("react-router-dom")
  return { ...original, useNavigate: () => navigateMock }
})

/** Minimal strain cart item used to seed the cart atom in tests. */
const mockStrainItem: StrainCartItem = {
  __typename: "Strain",
  id: "DBS0001",
  label: "testStrain",
  summary: "A test strain",
  in_stock: true,
  fee: 10,
}

/** A non-catalog route used to assert the navbar search is visible. */
const STRAIN_DETAIL_PATH = "/strains/DBS0001"

/**
 * Renders DscNavbar at the given path inside the minimal router and provider
 * tree required by the component. MockedProvider with no mocks is sufficient
 * because NavbarSearch's Apollo query is lazy and never fires on mount.
 */
const renderOnPath = (path: string, store = createStore()) =>
  render(
    <MockedProvider mocks={[]} addTypename={false}>
      <MemoryRouter initialEntries={[path]}>
        <Provider store={store}>
          <Routes>
            <Route element={<DscNavbar />}>
              <Route path="*" element={<></>} />
            </Route>
          </Routes>
        </Provider>
      </MemoryRouter>
    </MockedProvider>,
  )

const renderComponent = (store = createStore()) => renderOnPath("/", store)

beforeEach(() => {
  navigateMock.mockClear()
  useAuthorizationMock.mockReturnValue({
    isAuthenticated: false,
    isAuthorized: false,
    isLoading: false,
    user: undefined,
  })
})

// ── Presence ────────────────────────────────────────────────────────────────

test("renders the logo brand button", () => {
  renderComponent()
  expect(screen.getByRole("button", { name: /logo/i })).toBeInTheDocument()
})

test("renders the Explore menu button", () => {
  renderComponent()
  expect(
    screen.getByRole("navigation", { name: /^explore$/i }),
  ).toBeInTheDocument()
})

test("renders the Research menu button", () => {
  renderComponent()
  expect(
    screen.getByRole("navigation", { name: /^research$/i }),
  ).toBeInTheDocument()
})

test("renders the Dicty Stock Center menu button", () => {
  renderComponent()
  expect(
    screen.getByRole("navigation", { name: /^dicty stock center$/i }),
  ).toBeInTheDocument()
})

test("renders the Community menu button", () => {
  renderComponent()
  expect(
    screen.getByRole("navigation", { name: /^community$/i }),
  ).toBeInTheDocument()
})

test("renders the cart button", () => {
  renderComponent()
  expect(screen.getByRole("button", { name: /cart/i })).toBeInTheDocument()
})

// ── Navigation ───────────────────────────────────────────────────────────────

test("navigates home when the logo button is clicked", async () => {
  const user = userEvent.setup()
  renderComponent()

  await user.click(screen.getByRole("button", { name: /logo/i }))

  expect(navigateMock).toHaveBeenCalledWith("/")
})

test("navigates to /cart when the cart button is clicked", async () => {
  const user = userEvent.setup()
  renderComponent()

  await user.click(screen.getByRole("button", { name: /cart/i }))

  expect(navigateMock).toHaveBeenCalledWith("/cart")
})

// ── Contextual search visibility ─────────────────────────────────────────────

test("does not render the search input on the home page", () => {
  renderOnPath("/")
  expect(
    screen.queryByRole("textbox", { name: /search strains and plasmids/i }),
  ).not.toBeInTheDocument()
})

test("does not render the search input on the catalog page", () => {
  renderOnPath("/catalog")
  expect(
    screen.queryByRole("textbox", { name: /search strains and plasmids/i }),
  ).not.toBeInTheDocument()
})

test("does not render the search input on the strains catalog page", () => {
  renderOnPath("/strains")
  expect(
    screen.queryByRole("textbox", { name: /search strains and plasmids/i }),
  ).not.toBeInTheDocument()
})

test("does not render the search input on the plasmids catalog page", () => {
  renderOnPath("/plasmids")
  expect(
    screen.queryByRole("textbox", { name: /search strains and plasmids/i }),
  ).not.toBeInTheDocument()
})

test("renders the search input on a non-catalog page", () => {
  renderOnPath(STRAIN_DETAIL_PATH)
  expect(
    screen.getByRole("textbox", { name: /search strains and plasmids/i }),
  ).toBeInTheDocument()
})

test("renders the search input on the payment information page", () => {
  renderOnPath("/information/payment")
  expect(
    screen.getByRole("textbox", { name: /search strains and plasmids/i }),
  ).toBeInTheDocument()
})

// ── Search backdrop ──────────────────────────────────────────────────────────

const navSearchTerm = "axe"

const navSuggestionsMock = {
  request: {
    query: ListStockSuggestionsDocument,
    variables: { query: navSearchTerm, limit: QUERY_LIMIT },
  },
  result: {
    data: {
      listStockSuggestions: {
        totalCount: 1,
        limit: QUERY_LIMIT,
        suggestions: [
          {
            id: "DBS0001",
            entity: StockEntityType.Strain,
            field: StockSearchFieldEnum.Label,
            display_text: "axeA",
            score: 1,
          },
        ],
      },
    },
  },
}

const navbarSearchTestId = "navbar-search-backdrop"

test("search backdrop is present on pages that show the navbar search", () => {
  renderOnPath(STRAIN_DETAIL_PATH)
  expect(screen.getByTestId(navbarSearchTestId)).toBeInTheDocument()
})

test("search backdrop is not present on the home page", () => {
  renderOnPath("/")
  expect(screen.queryByTestId(navbarSearchTestId)).not.toBeInTheDocument()
})

test("search backdrop is not present on the catalog page", () => {
  renderOnPath("/catalog")
  expect(screen.queryByTestId(navbarSearchTestId)).not.toBeInTheDocument()
})

test("clicking the backdrop closes the search dropdown", async () => {
  const user = userEvent.setup()
  render(
    <MockedProvider mocks={[navSuggestionsMock]} addTypename={false}>
      <MemoryRouter initialEntries={[STRAIN_DETAIL_PATH]}>
        <Provider store={createStore()}>
          <Routes>
            <Route element={<DscNavbar />}>
              <Route path="*" element={<></>} />
            </Route>
          </Routes>
        </Provider>
      </MemoryRouter>
    </MockedProvider>,
  )

  await user.type(
    screen.getByRole("textbox", { name: /search strains and plasmids/i }),
    navSearchTerm,
  )
  expect(await screen.findByText("axeA")).toBeInTheDocument()

  await user.click(screen.getByTestId(navbarSearchTestId))
  expect(screen.queryByText("axeA")).not.toBeInTheDocument()
})

// ── Cart badge ────────────────────────────────────────────────────────────────

test("cart aria-label uses plural 'items' when the cart is empty", () => {
  renderComponent()
  expect(
    screen.getByRole("button", { name: "Cart, 0 items" }),
  ).toBeInTheDocument()
})

test("cart aria-label uses singular 'item' when there is one item", () => {
  const store = createStore()
  store.set(cartAtom, {
    strainItems: [mockStrainItem],
    plasmidItems: [],
    maxItems: 12,
  })
  renderComponent(store)

  expect(
    screen.getByRole("button", { name: "Cart, 1 item" }),
  ).toBeInTheDocument()
})

test("cart aria-label reflects the total number of items in the cart", () => {
  const store = createStore()
  store.set(cartAtom, {
    strainItems: [mockStrainItem, { ...mockStrainItem, id: "DBS0002" }],
    plasmidItems: [],
    maxItems: 12,
  })
  renderComponent(store)

  expect(
    screen.getByRole("button", { name: "Cart, 2 items" }),
  ).toBeInTheDocument()
})

// ── Authentication ────────────────────────────────────────────────────────────

test("renders the login button when authentication is enabled", () => {
  renderComponent()
  expect(screen.getByRole("button", { name: /login/i })).toBeInTheDocument()
})

/** Offsets of the red, green and blue channels inside a `#rrggbb` string. */
const CHANNEL_OFFSETS = [1, 3, 5]

/** WCAG relative-luminance weights of the red, green and blue channels. */
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722]

/** Minimum contrast ratio WCAG AA requires for normal-size text. */
const MIN_CONTRAST_RATIO = 4.5

/** Length of a hexadecimal colour written in its `#rgb` shorthand form. */
const SHORT_HEX_LENGTH = 4

/**
 * Expands a `#rgb` shorthand colour into its equivalent `#rrggbb` form.
 *
 * @param hex - A three- or six-digit hexadecimal colour, e.g. `#fff`.
 * @returns The colour in six-digit form, e.g. `#ffffff`.
 */
const expandHex = (hex: string): string =>
  pipe(
    hex.length === SHORT_HEX_LENGTH,
    Bmatch(
      () => hex,
      () => `#${hex.slice(1).replaceAll(/./g, (channel) => channel.repeat(2))}`,
    ),
  )

/**
 * Converts an sRGB colour channel to its linear-light value.
 *
 * @param channel - The channel value, normalized to the 0-1 range.
 * @returns The linear-light value of the channel.
 */
const linearizeChannel = (channel: number): number =>
  pipe(
    channel <= 0.039_28,
    Bmatch(
      () => ((channel + 0.055) / 1.055) ** 2.4,
      () => channel / 12.92,
    ),
  )

/**
 * Computes the WCAG relative luminance of a colour.
 *
 * @param hex - A three- or six-digit hexadecimal colour, e.g. `#e5e9f0`.
 * @returns The relative luminance, between 0 (black) and 1 (white).
 */
const relativeLuminance = (hex: string): number => {
  const expanded = expandHex(hex)
  return pipe(
    CHANNEL_OFFSETS,
    AreduceWithIndex(
      0,
      (index, sum, offset) =>
        sum +
        pipe(
          Number.parseInt(expanded.slice(offset, offset + 2), 16) / 255,
          linearizeChannel,
        ) *
          LUMINANCE_WEIGHTS[index],
    ),
  )
}

/**
 * Computes the WCAG contrast ratio between two colours.
 *
 * @param foreground - The six-digit hexadecimal colour of the text.
 * @param background - The six-digit hexadecimal colour behind the text.
 * @returns The contrast ratio, between 1 (identical colours) and 21.
 */
const contrastRatio = (foreground: string, background: string): number => {
  const luminances = [
    relativeLuminance(foreground),
    relativeLuminance(background),
  ].sort((first, second) => second - first)
  const [lighter, darker] = luminances
  return (lighter + 0.05) / (darker + 0.05)
}

test("takes the auth button colour from the theme's primary contrast text", () => {
  const theme = createTheme({
    palette: { primary: { main: indigo[50], contrastText: "#2e3440" } },
  })
  expect(authButtonSx(theme)["& button"].color).toBe(
    theme.palette.primary.contrastText,
  )
})

test("keeps the auth button readable on the light nordic navbar", () => {
  expect(
    contrastRatio(
      authButtonSx(nordicThemeV5)["& button"].color,
      nordicThemeV5.palette.primary.dark,
    ),
  ).toBeGreaterThanOrEqual(MIN_CONTRAST_RATIO)
})

test("keeps the auth button readable on the dark dicty navbar", () => {
  expect(
    contrastRatio(
      authButtonSx(dictyThemeV5)["& button"].color,
      dictyThemeV5.palette.primary.dark,
    ),
  ).toBeGreaterThanOrEqual(MIN_CONTRAST_RATIO)
})

// ── Dicty Stock Center menu contents ──────────────────────────────────────────

/**
 * Opens the "Dicty Stock Center" dropdown so its links can be inspected.
 */
const openStockCenterMenu = async () => {
  const user = userEvent.setup()
  renderComponent()
  await user.hover(
    screen.getByRole("navigation", { name: /^dicty stock center$/i }),
  )
}

test("links the Standard Operating Procedures item to the internal SOP page", async () => {
  await openStockCenterMenu()
  expect(
    screen.getByRole("link", { name: /standard operating procedures/i }),
  ).toHaveAttribute("href", expect.stringContaining("/information/sop/show"))
})

test("links the Strains catalog item to the strains resource route", async () => {
  await openStockCenterMenu()
  expect(screen.getByRole("link", { name: /^strains$/i })).toHaveAttribute(
    "href",
    expect.stringContaining("/strains"),
  )
})

test("links the Plasmids catalog item to the plasmids resource route", async () => {
  await openStockCenterMenu()
  expect(screen.getByRole("link", { name: /^plasmids$/i })).toHaveAttribute(
    "href",
    expect.stringContaining("/plasmids"),
  )
})

test("links the Full Catalog item to the catalog page", async () => {
  await openStockCenterMenu()
  expect(screen.getByRole("link", { name: /full catalog/i })).toHaveAttribute(
    "href",
    expect.stringContaining("/catalog"),
  )
})

// ── Authorized vs unauthorized editable content links ─────────────────────────

const MOCK_STOCK_CENTER_URL = "https://stockcenter.example.com"

const flattenLinks = (isAuthorized: boolean) =>
  createNavbarItems(MOCK_STOCK_CENTER_URL, isAuthorized).data.flatMap(
    ({ sections }) =>
      sections.flatMap((column) => column.flatMap(({ links }) => links)),
  )

const STATIC_LABELS = new Set([
  "Stock Center Home",
  "Full Catalog",
  "Strains",
  "Plasmids",
  "Standard Operating Procedures",
])

test("points editable content links to /show when unauthorized", () => {
  const editableLinks = flattenLinks(false).filter(
    ({ label }) => !STATIC_LABELS.has(label),
  )

  expect(editableLinks.length).toBeGreaterThan(0)
  editableLinks.forEach(({ href }) => {
    expect(href).toMatch(/\/show$/)
  })
})

test("points editable content links to /editable when authorized", () => {
  const editableLinks = flattenLinks(true).filter(
    ({ label }) => !STATIC_LABELS.has(label),
  )

  expect(editableLinks.length).toBeGreaterThan(0)
  editableLinks.forEach(({ href }) => {
    expect(href).toMatch(/\/editable$/)
  })
})

test("keeps static routes unchanged when authorized", () => {
  const links = new Map(
    flattenLinks(true).map(({ label, href }) => [label, href]),
  )

  expect(links.get("Stock Center Home")).toBe(MOCK_STOCK_CENTER_URL)
  expect(links.get("Full Catalog")).toBe(`${MOCK_STOCK_CENTER_URL}/catalog`)
  expect(links.get("Strains")).toBe(`${MOCK_STOCK_CENTER_URL}/strains`)
  expect(links.get("Plasmids")).toBe(`${MOCK_STOCK_CENTER_URL}/plasmids`)
  expect(links.get("Standard Operating Procedures")).toBe(
    `${MOCK_STOCK_CENTER_URL}/information/sop/show`,
  )
})

test("renders /show hrefs for editable content pages when user is not authorized", async () => {
  await openStockCenterMenu()

  expect(screen.getByRole("link", { name: /^ordering$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/information\/order\/show$/),
  )
  expect(screen.getByRole("link", { name: /^faq$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/information\/faq\/show$/),
  )
})

const MOCK_AUTHORIZED_USER: UserWithRoles = {
  iss: "https://logto.example.com/oidc",
  sub: "user-1",
  aud: "stock-center",
  exp: 0,
  iat: 0,
  name: "Admin User",
  email: "admin@example.com",
  roles: ["content-admin"],
}

test("renders /editable hrefs for editable content pages when user is authorized", async () => {
  useAuthorizationMock.mockReturnValue({
    isAuthenticated: true,
    isAuthorized: true,
    isLoading: false,
    user: MOCK_AUTHORIZED_USER,
  })

  await openStockCenterMenu()

  expect(screen.getByRole("link", { name: /^ordering$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/information\/order\/editable$/),
  )
  expect(
    screen.getByRole("link", { name: /^depositing materials$/i }),
  ).toHaveAttribute(
    "href",
    expect.stringMatching(/\/information\/deposit\/editable$/),
  )
  expect(
    screen.getByRole("link", { name: /^payment information$/i }),
  ).toHaveAttribute(
    "href",
    expect.stringMatching(/\/information\/payment\/editable$/),
  )
  expect(screen.getByRole("link", { name: /^faq$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/information\/faq\/editable$/),
  )
  expect(
    screen.getByRole("link", { name: /standard operating procedures/i }),
  ).toHaveAttribute("href", expect.stringMatching(/\/information\/sop\/show$/))
})

test("renders /editable hrefs in Explore, Research, and Community menus when authorized", async () => {
  useAuthorizationMock.mockReturnValue({
    isAuthenticated: true,
    isAuthorized: true,
    isLoading: false,
    user: MOCK_AUTHORIZED_USER,
  })

  const user = userEvent.setup()
  renderComponent()

  await user.hover(screen.getByRole("navigation", { name: /^explore$/i }))
  expect(screen.getByRole("link", { name: /^dicty art$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/explore\/art\/editable$/),
  )

  await user.hover(screen.getByRole("navigation", { name: /^research$/i }))
  expect(screen.getByRole("link", { name: /^techniques$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/research\/techniques\/editable$/),
  )

  await user.hover(screen.getByRole("navigation", { name: /^community$/i }))
  expect(screen.getByRole("link", { name: /^cite us$/i })).toHaveAttribute(
    "href",
    expect.stringMatching(/\/community\/citation\/editable$/),
  )
})
