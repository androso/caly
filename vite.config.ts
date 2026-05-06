import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:5174"
    }
  },
  test: {
    css: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts"
  }
});
