import { Theme } from "@mui/material/styles"
import Box from "@mui/material/Box"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faExternalLink } from "@fortawesome/free-solid-svg-icons"

const INLINE_FLEX_DISPLAY = "inline-flex"
const LINK_ICON_SIZE = "22px"
const LINK_ICON_TRANSITION = "background-color 0.2s"

type LinkTagProperties = {
  /** The item to link to */
  item: string
  /** The subroute to use (i.e. publication, gene) */
  route: string
}

/**
 * LinkTag is a pill-style display for showing gene links with two separate
 * color-coded links (internal and outgoing to dictyBase).
 *
 * @param properties - Component properties containing the target item and subroute.
 * @returns A pill-styled element containing two color-coded links.
 */
const LinkTag = ({ item, route }: LinkTagProperties) => (
  <Box
    component="span"
    sx={(theme: Theme) => ({
      display: INLINE_FLEX_DISPLAY,
      alignItems: "center",
      gap: theme.spacing(1),
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
      border: `1px solid ${theme.palette.primary.dark}`,
      borderRadius: "16px",
      padding: "4px 12px",
      lineHeight: 1.5,
      marginRight: "5px",
      fontFamily: theme.typography.button.fontFamily,
      fontWeight: theme.typography.button.fontWeight,
      fontSize: theme.typography.body2.fontSize,
    })}>
    <Box component="span" sx={{ textTransform: "initial" }}>
      {item}
    </Box>
    <Box
      component="a"
      href={`${import.meta.env.VITE_APP_GENE_PAGE_URL}/${item}`}
      title={`View ${route} ${item}`}
      sx={(theme: Theme) => ({
        display: INLINE_FLEX_DISPLAY,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.palette.info.main,
        color: theme.palette.info.contrastText,
        borderRadius: "50%",
        width: LINK_ICON_SIZE,
        height: LINK_ICON_SIZE,
        transition: LINK_ICON_TRANSITION,
        "&:hover, &.Mui-focusVisible": {
          backgroundColor: theme.palette.info.dark,
        },
        "& .MuiIcon--fa": {
          padding: 0,
        },
      })}>
      <FontAwesomeIcon icon={faExternalLink} size="xs" />
    </Box>
    <Box
      component="a"
      href={`${import.meta.env.VITE_APP_DICTY_ALT_URL}/${item}`}
      title={`View ${route} ${item} on dictyBase`}
      sx={(theme: Theme) => ({
        display: INLINE_FLEX_DISPLAY,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.palette.success.main,
        color: theme.palette.success.contrastText,
        borderRadius: "50%",
        width: LINK_ICON_SIZE,
        height: LINK_ICON_SIZE,
        transition: LINK_ICON_TRANSITION,
        "&:hover, &.Mui-focusVisible": {
          backgroundColor: theme.palette.success.dark,
        },
        "& .MuiIcon--fa": {
          padding: 0,
        },
      })}>
      <FontAwesomeIcon icon={faExternalLink} size="xs" />
    </Box>
  </Box>
)

export { LinkTag }
