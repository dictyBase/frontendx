import { createRoot } from "react-dom/client"
import CssBaseline from "@material-ui/core/CssBaseline"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import { ErrorBoundary } from "@dictybase/ui-common"
import { AppProviders } from "./components/layout/AppProviders"
import { App } from "./components/layout/App"
import Home from "./pages/index"
import PublicationPageWrapper from "./pages/[id]/index"
import Callback from "./pages/callback"

const PublicationApp = () => (
  <AppProviders>
    <CssBaseline />
    <link rel="shortcut icon" href="/publication/favicon.ico" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, shrink-to-fit=no"
    />
    <meta name="theme-color" content="#000000" />
    <link rel="manifest" href="/publication/manifest.json" />
    <title>dictyBase Literature</title>
    <ErrorBoundary>
      <App>
        <BrowserRouter basename="/publication">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/callback" element={<Callback />} />
            <Route path="/:id" element={<PublicationPageWrapper />} />
          </Routes>
        </BrowserRouter>
      </App>
    </ErrorBoundary>
  </AppProviders>
)

/**
 * Bootstraps the publication application, enabling the MSW service worker when
 * `VITE_APP_DEPLOY_ENV === "mock"` before mounting React.
 *
 * @returns Promise resolving after the application root has been rendered.
 */
const main = async () => {
  if (import.meta.env.VITE_APP_DEPLOY_ENV === "mock") {
    const { worker } = await import("./mocks/browser")
    await worker.start({
      serviceWorker: {
        url: "/publication/mockServiceWorker.js",
      },
    })
  }
  const container = document.querySelector("#root")
  if (!container) throw new Error("Failed to find the root element")
  const root = createRoot(container)
  root.render(<PublicationApp />)
}

main()
