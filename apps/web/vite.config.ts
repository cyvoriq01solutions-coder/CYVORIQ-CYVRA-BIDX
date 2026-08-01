import { fileURLToPath } from "node:url";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  // Vite defaults to looking for .env files next to this config file
  // (apps/web/). This points it at the repo root instead, so there's one
  // shared .env for the whole project rather than a second copy here.
  envDir: path.resolve(__dirname, "../.."),
  server: {
    port: 5173,
  },
});
