import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { dependencies } from './package.json';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.SMARTSHOP_NATIVE_PREVIEW': JSON.stringify(process.env.SMARTSHOP_PHONE_PREVIEW === '1'),
  },
  build: {
    rollupOptions: {
      output: {
        assetFileNames(asset) {
          // LiteRT's classic loader fetches its companion Wasm by its original filename.
          if (asset.names.some(name => /^litert_wasm_compat_internal\.(js|wasm)$/.test(name))) {
            return `assets/litert-${dependencies['@litertjs/core']}/[name][extname]`;
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: process.env.SMARTSHOP_API_PROXY || 'http://127.0.0.1:3001', changeOrigin: true } },
  },
});
