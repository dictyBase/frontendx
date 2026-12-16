// eslint-disable-next-line unicorn/prevent-abbreviations
interface ImportMetaEnv {
  VITE_APP_STOCKCENTER_URL: string
  VITE_APP_FRONTPAGE_URL: string
  VITE_APP_GENE_PAGE_URL: string
  VITE_APP_DICTY_ALT_URL: string
  VITE_APP_LOGTO_API_SECOND_RESOURCE: string
  VITE_APP_ONTOLOGY_URL: string
}

interface ImportMeta {
  env: ImportMetaEnv
}
