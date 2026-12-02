import { createRecommendedOxlintConfig } from "@herbcaudill/eslint-plugin"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [
    createRecommendedOxlintConfig({
      // Vercel functions must default-export a handler named after the route.
      exportFileExceptions: {
        frameworkFilePatterns: ["api/**"],
      },
      testStoryFileExceptions: {
        frameworkFilePatterns: ["e2e/**"],
      },
    }),
  ],
})
