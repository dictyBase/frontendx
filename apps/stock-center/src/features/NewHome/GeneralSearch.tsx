import { useRef } from "react"
import { Box, Typography, ClickAwayListener } from "@mui/material"
import { SEARCH_MAX_WIDTH, MIN_CHARS } from "./types"
import { SearchInput } from "./SearchInput"
import { SearchDropdown } from "./SearchDropdown"
import { RecentStockSearches } from "./RecentStockSearches"
import { useComprehensiveSearch } from "./useComprehensiveSearch"

const GeneralSearch = () => {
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
    handleSearch,
  } = useComprehensiveSearch()
  return (
    <Box sx={{ width: "100%", maxWidth: SEARCH_MAX_WIDTH, pt: 9 }}>
      <Typography
        variant="h2"
        sx={{
          fontSize: { xs: "1rem", md: "1.1rem" },
          fontWeight: 600,
          color: "#718096",
          textAlign: "center",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          mb: 1,
        }}>
        Dicty Stock Center
      </Typography>
      <Typography
        variant="h1"
        sx={{
          fontSize: { xs: "2rem", md: "2.75rem" },
          fontWeight: 800,
          color: "#1a202c",
          textAlign: "center",
          letterSpacing: "-0.5px",
          mb: 2,
        }}>
        Explore the Catalog
      </Typography>
      <Typography
        sx={{
          fontSize: "0.95rem",
          color: "#718096",
          textAlign: "center",
          lineHeight: 1.7,
          mb: 4,
        }}>
        A rapidly growing central repository for{" "}
        <em>Dictyostelium discoideum</em> strains and those of related species,
        plasmids, commonly used food bacteria, and other materials such as
        antibodies.
      </Typography>

      <ClickAwayListener onClickAway={handleClickAway}>
        <Box sx={{ flexGrow: 1 }}>
          <SearchInput
            anchorRef={anchorReference}
            inputValue={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            onSearch={handleSearch}
          />

          <SearchDropdown
            open={open && searchTerm.length >= MIN_CHARS}
            anchorEl={anchorReference.current}
            navItems={navItems}
            activeIndex={activeIndex}
            isLoading={isLoading}
            hasResults={hasResults}
            searchTerm={searchTerm}
          />
        </Box>
      </ClickAwayListener>

      <RecentStockSearches />

      <Box
        sx={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.3)",
          zIndex: 1200,
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
          transition: "opacity 0.2s ease",
        }}
      />
    </Box>
  )
}

export { GeneralSearch }
