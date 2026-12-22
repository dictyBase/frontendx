import { useRef, useState, type ReactNode } from "react"
import {
  AppBar,
  Badge,
  Box,
  Button,
  ClickAwayListener,
  Divider,
  IconButton,
  InputBase,
  Paper,
  Portal,
  Toolbar,
} from "@mui/material"
import type { Theme } from "@mui/material/styles"
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart"
import SearchIcon from "@mui/icons-material/Search"
import { Outlet, useLocation, useNavigate } from "react-router-dom"
import { useAtomValue } from "jotai"
import { match, P } from "ts-pattern"
import { pipe } from "fp-ts/function"
import { map as Amap } from "fp-ts/Array"
import { match as Bmatch } from "fp-ts/boolean"
import {
  AUTH_ENABLED,
  LoginButton,
  LogoutButton,
  getCallbackPath,
  getHomePath,
  useAuthorization,
  type UserWithRoles,
} from "@dictybase/auth-mui5"
import {
  Option,
  some,
  none,
  map as Omap,
  getOrElse as OgetOrElse,
} from "fp-ts/Option"
import { currentCartQuantityAtom } from "../cartState"
import { useComprehensiveSearch } from "../features/NewHome/useComprehensiveSearch"
import { SearchDropdown } from "../features/NewHome/SearchDropdown"
import { MIN_CHARS } from "../features/NewHome/types"
import { DscNavbarMenu } from "./DscNavbarMenu"
import DictyHolidayLogo from "../assets/dictybase-08-holly-and-lights.png"

/**
 * Routes that already provide their own full-page search experience.
 * The navbar search input is suppressed on these paths.
 */
const SEARCH_HIDDEN_PATHS = new Set(["/", "/catalog", "/strains", "/plasmids"])

/**
 * Paths of the catalog resource pages, relative to the stock center url.
 *
 * `/catalog` is the combined search; `/strains` and `/plasmids` are the
 * per-entity catalog resources. Entity filtering is modelled by the route
 * itself rather than an `?entity` query parameter.
 */
const CATALOG_ROUTE = "/catalog"
const STRAINS_ROUTE = "/strains"
const PLASMIDS_ROUTE = "/plasmids"

/** Roles that unlock the content administration menus. */
const AUTHORIZED_ROLES = ["content-admin"]

/**
 * Builds the `sx` styles for the wrapper around the login / logout controls.
 *
 * The auth package hard-codes its own colours on those controls, so they are
 * overridden from the wrapper. The colour is derived from
 * `primary.contrastText`, i.e. the colour that is guaranteed to contrast with
 * the bar background (`primary.dark`), so the controls stay readable whether
 * the active theme renders a light or a dark bar.
 *
 * @param theme - The active MUI theme.
 * @returns The `sx` prop for the auth wrapper, whose `& button` selector
 *   restyles the auth package's icon button / button.
 */
const authButtonSx = (theme: Theme) => ({
  display: "flex",
  alignItems: "center",
  ml: 0.5,
  "& button": { color: theme.palette.primary.contrastText },
})

/**
 * Builds the `DscNavbar` dropdown menu data for either an unauthorized or an
 * authorized user.
 *
 * Editable content pages point to `/editable` when `isAuthorized` is `true`
 * and to `/show` otherwise. Static pages (such as the catalog routes and the
 * Standard Operating Procedures PDF viewer) keep their fixed routes.
 *
 * @param stockCenterUrl - Base URL of the stock center application.
 * @param isAuthorized - Whether the current user holds an authorized content
 *   role.
 * @returns The navigation menu sections rendered by {@link DscNavbar}.
 */
const createNavbarItems = (stockCenterUrl: string, isAuthorized = false) => {
  const authorizationSegment = pipe(
    isAuthorized,
    Bmatch(
      () => "show",
      () => "editable",
    ),
  )

  return {
    data: [
      {
        label: "Explore",
        sections: [
          [
            {
              category: some("EXPLORE"),
              links: [
                {
                  label: "Dicty Art",
                  href: `${stockCenterUrl}/explore/art/${authorizationSegment}`,
                },
                {
                  label: "Gallery",
                  href: `${stockCenterUrl}/explore/gallery/${authorizationSegment}`,
                },
                {
                  label: "Learn About Dicty",
                  href: `${stockCenterUrl}/explore/learn/${authorizationSegment}`,
                },
                {
                  label: "Teaching Protocols",
                  href: `${stockCenterUrl}/explore/teach/${authorizationSegment}`,
                },
                {
                  label: "Useful Links",
                  href: `${stockCenterUrl}/explore/links/${authorizationSegment}`,
                },
              ],
            },
          ],
        ],
      },
      {
        label: "Research",
        sections: [
          [
            {
              category: some("RESEARCH"),
              links: [
                {
                  label: "Techniques",
                  href: `${stockCenterUrl}/research/techniques/${authorizationSegment}`,
                },
                {
                  label: "Anatomy Ontology",
                  href: `${stockCenterUrl}/research/ontology/${authorizationSegment}`,
                },
                {
                  label: "Codon Bias Table",
                  href: `${stockCenterUrl}/research/codon/${authorizationSegment}`,
                },
                {
                  label: "Nomenclature Guidelines",
                  href: `${stockCenterUrl}/research/nomenclature/${authorizationSegment}`,
                },
                {
                  label: "Phenotyping",
                  href: `${stockCenterUrl}/research/phenotype/${authorizationSegment}`,
                },
                {
                  label: "Axenic Strain History",
                  href: `${stockCenterUrl}/research/strain-history/${authorizationSegment}`,
                },
                {
                  label: "Track Maxima",
                  href: `${stockCenterUrl}/research/trackmaxima/${authorizationSegment}`,
                },
              ],
            },
          ],
        ],
      },
      {
        label: "Dicty Stock Center",
        sections: [
          [
            {
              category: some("HOME"),
              links: [
                {
                  label: "Stock Center Home",
                  href: `${stockCenterUrl}`,
                },
              ],
            },
            {
              category: some("CATALOGS"),
              links: [
                {
                  label: "Full Catalog",
                  href: `${stockCenterUrl}${CATALOG_ROUTE}`,
                },
                {
                  label: "Strains",
                  href: `${stockCenterUrl}${STRAINS_ROUTE}`,
                },
                {
                  label: "Plasmids",
                  href: `${stockCenterUrl}${PLASMIDS_ROUTE}`,
                },
              ],
            },
          ],
          [
            {
              category: some("INFORMATION"),
              links: [
                {
                  label: "Ordering",
                  href: `${stockCenterUrl}/information/order/${authorizationSegment}`,
                },
                {
                  label: "Depositing Materials",
                  href: `${stockCenterUrl}/information/deposit/${authorizationSegment}`,
                },
                {
                  label: "Payment Information",
                  href: `${stockCenterUrl}/information/payment/${authorizationSegment}`,
                },
                {
                  label: "Standard Operating Procedures",
                  href: `${stockCenterUrl}/information/sop/show`,
                },
                {
                  label: "FAQ",
                  href: `${stockCenterUrl}/information/faq/${authorizationSegment}`,
                },
              ],
            },
          ],
        ],
      },
      {
        label: "Community",
        sections: [
          [
            {
              category: some("COMMUNITY"),
              links: [
                {
                  label: "Cite Us",
                  href: `${stockCenterUrl}/community/citation/${authorizationSegment}`,
                },
                {
                  label: "Dicty Annual Conferences",
                  href: `${stockCenterUrl}/community/conference/${authorizationSegment}`,
                },
                {
                  label: "Dicty Email Forum",
                  href: `${stockCenterUrl}/community/listserv/${authorizationSegment}`,
                },
                {
                  label: "Dicty Labs",
                  href: `${stockCenterUrl}/community/labs/${authorizationSegment}`,
                },
                {
                  label: "History",
                  href: `${stockCenterUrl}/community/history/${authorizationSegment}`,
                },
                {
                  label: "Jobs",
                  href: `${stockCenterUrl}/community/jobs/${authorizationSegment}`,
                },
                {
                  label: "Community Annotations",
                  href: `${stockCenterUrl}/community/annotations/${authorizationSegment}`,
                },
              ],
            },
          ],
        ],
      },
    ],
  }
}

export { createNavbarItems }
/** Shared sx styles applied to every nav button in the toolbar. */
const navButtonSx = {
  textTransform: "none",
  fontWeight: 500,
  fontSize: "0.875rem",
  "&:hover": { backgroundColor: "rgba(255,255,255,0.1)" },
} as const

/**
 * Compact search bar rendered inside the navbar on pages that do not have
 * their own full-page search (i.e. any page other than `/` and `/catalog`).
 *
 * Reuses {@link useComprehensiveSearch} and {@link SearchDropdown} from the
 * landing-page hero search. The input and backdrop are styled to fit the dark
 * toolbar while preserving identical query and keyboard-navigation behaviour.
 */
const NavbarSearch = () => {
  const anchorReference = useRef<HTMLDivElement>(null)
  const {
    inputValue,
    searchTerm,
    open,
    activeIndex,
    navItems,
    isLoading,
    hasResults,
    handleInputChange,
    handleKeyDown,
    handleClickAway,
    handleFocus,
  } = useComprehensiveSearch()

  return (
    <ClickAwayListener onClickAway={handleClickAway}>
      <Box sx={{ position: "relative", width: 320 }}>
        <Paper
          ref={anchorReference}
          elevation={0}
          sx={{
            display: "flex",
            alignItems: "center",
            borderRadius: "8px",
            height: 38,
            px: 1.5,
            zIndex: 1200,
            backgroundColor: "#ffffff",
            border: "1.5px solid #e2e8f0",
          }}>
          <SearchIcon
            sx={{
              color: "#a0aec0",
              fontSize: "1.1rem",
              mr: 0.75,
            }}
          />
          <InputBase
            fullWidth
            placeholder="Search strains and plasmids"
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            sx={{
              color: "#1a202c",
              fontSize: "0.875rem",
              "& input::placeholder": {
                color: "#a0aec0",
                opacity: 1,
              },
            }}
            inputProps={{ "aria-label": "search strains and plasmids" }}
          />
        </Paper>

        <SearchDropdown
          open={open && searchTerm.length >= MIN_CHARS}
          anchorEl={anchorReference.current}
          navItems={navItems}
          activeIndex={activeIndex}
          isLoading={isLoading}
          hasResults={hasResults}
          searchTerm={searchTerm}
        />

        {/* Backdrop — clicking it closes the dropdown */}
        <Portal>
          <Box
            data-testid="navbar-search-backdrop"
            onClick={handleClickAway}
            sx={{
              position: "fixed",
              inset: 0,
              zIndex: 1299,
              backgroundColor: "rgba(0,0,0,0.3)",
              opacity: pipe(
                open,
                Bmatch(
                  () => 0,
                  () => 1,
                ),
              ),
              pointerEvents: pipe(
                open,
                Bmatch(
                  () => "none" as const,
                  () => "auto" as const,
                ),
              ),
              transition: "opacity 0.2s ease",
            }}
          />
        </Portal>
      </Box>
    </ClickAwayListener>
  )
}

type NavbarAuthProperties = {
  isAuthenticated: boolean
  user: UserWithRoles | undefined
}

/**
 * Renders the login / logout control for the navbar.
 *
 * An authenticated user gets the `LogoutButton` dropdown, everybody else gets
 * the `LoginButton` that starts the Logto sign-in flow.
 */
const NavbarAuth = ({ isAuthenticated, user }: NavbarAuthProperties) => {
  const basename = import.meta.env.VITE_APP_BASENAME

  return (
    <Box sx={authButtonSx}>
      {match({ isAuthenticated, user })
        .with(
          { isAuthenticated: true, user: P.not(undefined) },
          ({ user: authenticatedUser }) => (
            <LogoutButton
              url={getHomePath(basename)}
              frontPageUrl={import.meta.env.VITE_APP_FRONTPAGE_URL}
              user={authenticatedUser as UserWithRoles}
            />
          ),
        )
        .otherwise(() => (
          <LoginButton url={getCallbackPath(basename)} />
        ))}
    </Box>
  )
}

type DscNavbarViewProperties = {
  isAuthorized?: boolean
  authControl?: ReactNode
}

/**
 * Presentational shell for {@link DscNavbar}. Accepts authorization state and
 * an optional auth control so that Logto hooks are only mounted when
 * `AUTH_ENABLED` is `true`.
 */
const DscNavbarView = ({
  isAuthorized = false,
  authControl = <></>,
}: DscNavbarViewProperties) => {
  const [openMenu, setOpenMenu] = useState<Option<string>>(none)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const cartCount = useAtomValue(currentCartQuantityAtom)

  const cartAriaLabel = `Cart, ${cartCount} item${pipe(
    cartCount === 1,
    Bmatch(
      () => "s", // onFalse: not exactly 1 → plural
      () => "", //  onTrue: exactly 1 → singular
    ),
  )}`

  const { data: navItems } = createNavbarItems(
    import.meta.env.VITE_APP_STOCKCENTER_URL,
    isAuthorized,
  )

  return (
    <>
      <AppBar
        position="sticky"
        sx={(theme) => ({
          backgroundColor: theme.palette.primary.dark,
          zIndex: 1300,
          mb: 4,
        })}>
        <Toolbar sx={{ gap: 0.5 }}>
          {/* Brand */}
          <Button
            onClick={() => navigate("/")}
            sx={{
              ...navButtonSx,
              fontWeight: 700,
              fontSize: "1rem",
              mr: 1,
            }}>
            <Box
              aria-label="logo"
              sx={{
                width: 120,
                height: 60,
              }}>
              <img
                alt=""
                src={DictyHolidayLogo}
                style={{ objectFit: "contain", height: "100%", width: "100%" }}
              />
            </Box>
          </Button>

          <Divider
            orientation="vertical"
            flexItem
            sx={(theme) => ({
              borderColor: theme.palette.primary.contrastText,
              mx: 0.5,
            })}
          />

          {/* Catalog + ordering links */}
          {pipe(
            navItems,
            Amap(({ label, sections }) => (
              <DscNavbarMenu
                key={label}
                setOpenMenu={setOpenMenu}
                label={label}
                sections={sections}
                open={pipe(
                  openMenu,
                  Omap((a) => a === label),
                  OgetOrElse(() => false),
                )}
              />
            )),
          )}
          <Box sx={{ flex: 1 }} />

          {/* Contextual search — suppressed on pages with their own search */}
          {pipe(
            SEARCH_HIDDEN_PATHS.has(pathname),
            Bmatch(
              () => <NavbarSearch />,
              () => <></>,
            ),
          )}

          {/* Cart */}
          <IconButton
            aria-label={cartAriaLabel}
            onClick={() => navigate("/cart")}>
            <Badge badgeContent={cartCount} color="error">
              <ShoppingCartIcon />
            </Badge>
          </IconButton>

          {authControl}
        </Toolbar>
      </AppBar>

      <Outlet />
    </>
  )
}

/**
 * Auth-aware wrapper around {@link DscNavbarView}. Kept in its own component
 * so that the Logto hooks (`useAuthorization`, `useLogto`) are only mounted
 * when authentication is enabled.
 */
const DscNavbarWithAuth = () => {
  const { isAuthenticated, isAuthorized, user } = useAuthorization({
    entries: AUTHORIZED_ROLES,
  })

  return (
    <DscNavbarView
      isAuthorized={isAuthorized}
      authControl={<NavbarAuth isAuthenticated={isAuthenticated} user={user} />}
    />
  )
}

/**
 * Application-level navigation bar and layout wrapper for the Dicty Stock
 * Center. Renders a sticky top bar then delegates page content via
 * `<Outlet />`.
 *
 * The bar exposes:
 * - A brand link back to the home page.
 * - Navigation dropdown menus whose editable content links point to
 *   `/editable` when the user is authorized and `/show` otherwise.
 * - A compact search input (left of the cart) on every page except `/` and
 *   `/catalog`, which provide their own full-page search experience.
 * - A shopping-cart icon badge showing the live item count, linking to the
 *   cart page.
 *
 * This component replaces the legacy `HeaderWithAuth` + `NavbarWithAuth`
 * pair and must be rendered inside a React Router context (it uses
 * `useNavigate`, `useLocation`, and renders `<Outlet />`).
 */
const DscNavbar = () =>
  pipe(
    AUTH_ENABLED,
    Bmatch(
      () => <DscNavbarView />,
      () => <DscNavbarWithAuth />,
    ),
  )

export { DscNavbar, authButtonSx }
