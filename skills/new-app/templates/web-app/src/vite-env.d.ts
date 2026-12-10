/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API origin baked into the bundle; empty means same origin. Public: never a secret. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
