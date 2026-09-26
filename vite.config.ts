import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { platformRequestProxy } from "@dev-mainsequence/command-center-sdk/vite";

const localCrmApiOrigin = process.env.CRM_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38641";
const localTauOrigin = process.env.CRM_LOCAL_TAU_ORIGIN ?? "http://127.0.0.1:38642";
const localGuideOrigin = process.env.CRM_LOCAL_GUIDE_ORIGIN ?? "http://127.0.0.1:38643";

export default defineConfig({
  plugins: [react(), platformRequestProxy()],
  server: {
    proxy: {
      "/api": {
        target: localCrmApiOrigin,
        changeOrigin: true,
      },
      "/extensions": {
        target: localCrmApiOrigin,
        changeOrigin: true,
      },
      "/tau": {
        target: localTauOrigin,
        changeOrigin: true,
        rewrite: path => path.replace(/^\/tau(?=\/|$)/, ""),
      },
      "/docs": localGuideOrigin,
    },
  },
  preview: {
    proxy: {},
  },
});
