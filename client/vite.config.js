import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  envDir: "..",
  server: {
    // 개발 중 /api 요청은 Node 서버(3001)로 전달
    proxy: { "/api": `http://localhost:${loadEnv(mode, "..", "").PORT || 3001}` }
  }
}));
