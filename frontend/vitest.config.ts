import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{js,jsx}', 'src/**/*.{test,spec}.{js,jsx}'],
    exclude: ['src/main.jsx', 'src/setupTests.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      reportsDirectory: './cobertura',
      thresholds: {
        global: {
          lines: 85,
          functions: 85,
          branches: 85,
          statements: 85,
        },
      },
    },
    setupFiles: ['./src/test/setup.js'],
  },
});