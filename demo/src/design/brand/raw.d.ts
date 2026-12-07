// Vite returns the file's text for `?raw` imports.
declare module '*.svg?raw' {
  const text: string;
  export default text;
}
// Vite's build-time file listing (the app does not load vite/client types).
interface ImportMeta {
  glob<T = unknown>(pattern: string, options?: { eager?: boolean; query?: string; import?: string }): Record<string, T>;
  /** Vite sets DEV while the site runs locally; drafts preview only then. */
  readonly env?: { DEV?: boolean };
}
