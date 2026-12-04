/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Freeze the app's clock at this ISO date (YYYY-MM-DD) and read the demo data snapshot. Used for previews. */
  readonly VITE_DEMO_DATE?: string;
  /** Protomaps hosted-API key. Without one the map shows terrain relief, places and pins but no roads or water. */
  readonly VITE_PROTOMAPS_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
