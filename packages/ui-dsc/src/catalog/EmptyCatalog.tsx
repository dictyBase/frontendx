import { Stack, Typography, Paper, Box } from "@mui/material"
import sadDicty from "../assets/sad-dicty.png"

const EmptyCatalog = ({ message }: { message: string }) => (
  <Paper
    sx={{
      height: "100%",
      overflow: "hidden",
      p: "40px",
      backgroundColor: "#ffffff",
      borderRadius: "8px",
      color: "#1a202c",
    }}>
    <Stack justifyContent="center" direction="row" sx={{ height: "100%" }}>
      <Stack justifyContent="center" alignItems="center" direction="column">
        <img src={sadDicty} alt="Sad Dicty -- Page Not Found" />
        <Typography
          variant="subtitle1"
          sx={{
            fontSize: "1rem",
            fontWeight: 400,
            lineHeight: 1.75,
            color: "#1a202c",
          }}>
          {message}
        </Typography>
        <Box height="40px" />
      </Stack>
    </Stack>
  </Paper>
)

export { EmptyCatalog }
