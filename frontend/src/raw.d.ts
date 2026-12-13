// Vite's ?raw imports (used by tests to read the real starter and the Go
// vocabulary, so the TypeScript side cannot drift from them).
declare module "*?raw" {
  const content: string;
  export default content;
}

// Image imports resolve to the URL Vite serves them at.
declare module "*.png" {
  const url: string;
  export default url;
}
