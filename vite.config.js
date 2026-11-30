import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Injects Vite-hashed asset URLs into dist/sw.js during production build
 * so Service Worker install precaches the full application shell for offline reloads.
 */
function swPrecacheAssetsPlugin() {
  return {
    name: 'sw-precache-assets',
    closeBundle() {
      const distDir = path.resolve('dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return;

      const assetUrls = fs
        .readdirSync(assetsDir)
        .filter((f) => /\.(js|css|woff2?|png|svg)$/i.test(f))
        .map((f) => `/assets/${f}`);

      let swCode = fs.readFileSync(swPath, 'utf-8');
      swCode = swCode.replace(
        "  '/icons/icon-512.png',\n];",
        `  '/icons/icon-512.png',\n${assetUrls.map((u) => `  '${u}',`).join('\n')}\n];`
      );
      fs.writeFileSync(swPath, swCode, 'utf-8');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), swPrecacheAssetsPlugin()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{js,jsx}'],
  },
});
