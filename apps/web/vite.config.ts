import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

// Единый .env лежит в корне репозитория (на два уровня выше apps/web).
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  version: string;
};
const envDir = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  const apiTarget = env.DEV_API_PROXY_TARGET || 'http://localhost:8787';

  return {
    envDir,
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      host: true, // доступ с телефона по локальной сети
      port: 5173,
      proxy: { '/api': { target: apiTarget, changeOrigin: true } },
    },
    preview: { host: true, port: 4173 },
    build: {
      target: 'es2020',
      // Phaser весит ~1.2 МБ и грузится лениво, только при запуске игры.
      chunkSizeWarningLimit: 1500,
      rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
    },
  };
});
