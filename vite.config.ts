import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';

function copyStaticAssetsPlugin() {
  return {
    name: 'copy-slm-static-assets',
    closeBundle() {
      const rootDir = process.cwd();
      const outDir = path.resolve(rootDir, 'dist');
      const appsSrc = path.resolve(rootDir, 'apps.json');
      const appsDest = path.resolve(outDir, 'apps.json');
      if (fs.existsSync(appsSrc)) {
        fs.copyFileSync(appsSrc, appsDest);
      }
      const imagesSrc = path.resolve(rootDir, 'Images');
      const imagesDest = path.resolve(outDir, 'Images');
      if (fs.existsSync(imagesSrc)) {
        fs.cpSync(imagesSrc, imagesDest, { recursive: true, force: true });
      }
      fs.writeFileSync(path.resolve(outDir, '.nojekyll'), '');
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), copyStaticAssetsPlugin()],
  build: {
    target: 'es2019',
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        admin: path.resolve(import.meta.dirname, 'admin.html')
      }
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000'
    }
  }
});
