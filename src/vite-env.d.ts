/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Freeze the app's clock at this ISO date (YYYY-MM-DD) and read the demo data snapshot. Used for previews. */
  readonly VITE_DEMO_DATE?: string;
  /** Protomaps hosted-API key. Without one the map draws its own base map from Natural Earth. */
  readonly VITE_PROTOMAPS_KEY?: string;
  /** Where Send feedback posts its note as JSON, such as a form service's endpoint. Without one, notes aren't sent. */
  readonly VITE_FEEDBACK_URL?: string;
  /** "artifact" when built to publish as a Claude artifact: hash routes, no service worker. */
  readonly VITE_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
