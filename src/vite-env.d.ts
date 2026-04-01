/// <reference types="vite/client" />

/** No `VITE_*` secrets: RPC keys live in server-only env (see `.env.example`). */
interface ImportMetaEnv {
  readonly VITE_EXAMPLE_UNUSED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
