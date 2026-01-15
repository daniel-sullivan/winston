import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      "@": "/src",
    },
  },
  server: {
    proxy: {
      // forward grpc-web to backend
      "/winston.frontend.StreamingService": {
        target: "http://localhost:8090",
        changeOrigin: true,
      },
      // forward go2rtc API calls to avoid CORS in development
      "/go2rtc-api": {
        target: "http://localhost:1984",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/go2rtc-api/, "/api"),
      },
    },
  },
})
