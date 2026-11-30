// Vite returns a hashed URL for an imported image.
declare module '*.webp' {
  const url: string;
  export default url;
}
