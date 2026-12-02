import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { VitePWA } from "vite-plugin-pwa"
import path from "path"
import { apiPlugin } from "./server/apiPlugin.js"

export default defineConfig(({ mode }) => ({
  server: {
    port: 5179,
  },
  plugins: [
    // The local API needs every variable, including secrets without the VITE_ prefix.
    apiPlugin(loadEnv(mode, import.meta.dirname, "")),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Calendar",
        short_name: "calendar",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#ffffff",
        icons: [
          { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        // Sign-in is a page visit to /api/google/login; the app shell must not answer it.
        navigateFallbackDenylist: [/^\/api\//],
      },
      // Herb runs the calendar from pnpm dev, so it must be installable there too.
      devOptions: { enabled: true, type: "module", navigateFallbackAllowlist: [/^\/(?!api\/)/] },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
}))
