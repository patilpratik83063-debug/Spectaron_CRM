import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  // Billing API (server/) — run `npm start` in ../server for local payments
  server: { proxy: { "/api": "http://127.0.0.1:3140" } },
  preview: { proxy: { "/api": "http://127.0.0.1:3140" } },
});
