/* eslint-disable unicorn/prevent-abbreviations */
/// <reference types="vite/client" />

interface ImportMetaEnv {
  VITE_LOGTO_ENDPOINT: string
  VITE_LOGTO_APPID: string
  VITE_APP_LOGTO_API_FIRST_RESOURCE: string
  VITE_APP_LOGTO_API_SECOND_RESOURCE: string
  VITE_MOCK_AUTH?: string
  VITE_APP_BASENAME: string
  VITE_APP_FRONTPAGE_URL: string
  VITE_APP_STOCKCENTER_URL: string
  VITE_APP_GENE_PAGE_URL: string
  VITE_APP_DICTY_ALT_URL: string
  VITE_STOCKS_COUNTS_URL: string
  VITE_APP_ONTOLOGY_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
