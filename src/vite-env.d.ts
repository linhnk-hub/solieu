/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BASE_PATH?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_AUTH_SALT?: string;
  readonly VITE_AUTH_HASH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'pdfmake/build/fonts/Roboto' {
  const robotoFont: {
    vfs: Record<string, string | { data: string; encoding?: string }>;
    fonts: Record<string, Record<string, string>>;
  };
  export = robotoFont;
}

