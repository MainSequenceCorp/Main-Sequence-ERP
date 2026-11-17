import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const repository=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../..");
export default defineConfig({
  root: path.join(repository,"apps/base"),
  envDir: repository,
  plugins: [react()],
  build: { outDir: path.join(repository,"dist/base"),emptyOutDir: true },
  server: { host: "127.0.0.1",port: 5175,strictPort: true,fs: { allow: [repository] },proxy: { "/api": { target: "http://127.0.0.1:38651",changeOrigin: true },"/docs": "http://127.0.0.1:3015" } },
  preview: { host: "127.0.0.1",port: 4175,strictPort: true },
});
