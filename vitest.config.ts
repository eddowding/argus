import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Workspace configuration - delegates to individual package configs
    workspace: [
      './apps/web/vitest.config.ts',
      './apps/worker/vitest.config.ts'
    ]
  }
})