import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The manifest installs the admin app from the domain root, so a build under a sub-path leaves it out.
const withoutManifest = { name: 'without-manifest', transformIndexHtml: (html) => html.replace(/\s*<link rel="manifest"[^>]*>/, '') };

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:5000';
  const base = env.BASE_PATH || '/';
  return {
    base,
    plugins: [react(), tailwindcss(), base !== '/' && withoutManifest],
    // The unified deployment must not inherit an old cross-origin API build setting.
    // It always has the backend beside it, so it keeps the database menu and real orders unless told otherwise.
    define: env.SERVE_FRONTEND === 'true' ? {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(''),
      'import.meta.env.VITE_DATA_SOURCE': JSON.stringify(env.VITE_DATA_SOURCE || 'api'),
    } : {},
    server: {
      host: '0.0.0.0',
      proxy: {
        '/api': { target, changeOrigin: true },
        '/uploads': { target, changeOrigin: true },
      },
    },
  };
});
