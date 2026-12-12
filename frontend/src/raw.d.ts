// Vite's ?raw imports (used by tests to read the real starter and the Go
// vocabulary, so the TypeScript side cannot drift from them).
declare module "*?raw" {
  const content: string;
  export default content;
}
