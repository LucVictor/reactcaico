/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import flowbiteReact from "flowbite-react/plugin/vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Publicado na subpasta /web/ do domínio do portal.
  base: "/web/",
  // The Flowbite plugin starts a file watcher in configureServer that keeps
  // Vitest's Vite servers alive, so it is only enabled outside tests.
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === "test" ? [] : [flowbiteReact()]),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
}));
