import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "path"

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    // Fixtures and date tests describe local times in Barcelona.
    env: { TZ: "Europe/Madrid" },
    setupFiles: ["./src/vitest-setup.ts"],
    exclude: ["node_modules", "e2e"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "virtual:pwa-register": path.resolve(
        import.meta.dirname,
        "node_modules/vite-plugin-pwa/dist/client/dev/register.js",
      ),
    },
  },
})
