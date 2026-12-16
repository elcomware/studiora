import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import wails from "@wailsio/runtime/plugins/vite";

// --mode e2e builds the same app for an ordinary browser: @wailsio/runtime
// is replaced by an HTTP shim (src/e2e/wails-runtime.ts) that talks to the
// real Go API through internal/presentation/httpbridge.
export default defineConfig(({ mode }) => ({
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WAILS_VITE_PORT) || 9245,
    strictPort: true,
  },
  plugins: mode === "e2e" ? [react()] : [react(), wails("./bindings")],
  resolve:
    mode === "e2e"
      ? { alias: { "@wailsio/runtime": new URL("./src/e2e/wails-runtime.ts", import.meta.url).pathname } }
      : undefined,
  build: mode === "e2e" ? { outDir: "dist-e2e" } : { manifest: mode === "production" },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
}));
