import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function generateSharePages(appsPath: string, outDir: string) {
  if (!fs.existsSync(appsPath)) return;
  let items: Array<{
    id?: string;
    name?: string;
    type?: string;
    subtitle?: string;
    iconImage?: string;
    description?: { bn?: string; en?: string };
    screenshots?: string[];
    desktopScreenshots?: string[];
  }> = [];

  try {
    const raw = fs.readFileSync(appsPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    return;
  }

  const siteUrl = (process.env.SITE_URL || 'https://salimbd71.github.io/slm-technology').replace(/\/+$/, '');
  const shareDir = path.resolve(outDir, 'share');
  fs.mkdirSync(shareDir, { recursive: true });

  for (const item of items) {
    const id = String(item.id || '').trim();
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) continue;

    const name = String(item.name || 'SLM TECHNOLOGY').trim();
    const isWebsite = item.type === 'website';
    const title = `${name} — ${isWebsite ? 'Responsive Website' : 'Android App'} | SLM TECHNOLOGY`;
    const descSource =
      item.description?.bn || item.description?.en || item.subtitle || `${name} by SLM TECHNOLOGY`;
    const desc =
      descSource.length > 180 ? `${descSource.slice(0, 177).replace(/\s+\S*$/, '')}...` : descSource;

    const previewRel =
      (isWebsite && item.desktopScreenshots?.[0]) ||
      item.screenshots?.[0] ||
      item.iconImage ||
      'Images/hero_bg.jpg';
    const previewAbs = /^https?:\/\//i.test(previewRel)
      ? previewRel
      : `${siteUrl}/${previewRel.replace(/^\/+/, '')}`;

    const shareUrl = `${siteUrl}/share/${encodeURIComponent(id)}.html`;
    const targetRel = `../?app=${encodeURIComponent(id)}`;
    const targetAbs = `${siteUrl}/?app=${encodeURIComponent(id)}`;

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="SLM TECHNOLOGY" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:image" content="${escapeHtml(previewAbs)}" />
  <meta property="og:url" content="${escapeHtml(shareUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(desc)}" />
  <meta name="twitter:image" content="${escapeHtml(previewAbs)}" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(targetRel)}" />
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #090D16; color: #f8fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; text-align: center; padding: 24px; }
    a { color: #818cf8; text-decoration: none; font-weight: 600; }
  </style>
  <script>window.location.replace(${JSON.stringify(targetRel)});</script>
</head>
<body>
  <div>
    <h1 style="font-size:20px;margin:0 0 8px;">${escapeHtml(name)}</h1>
    <p style="font-size:14px;color:#94a3b8;margin:0 0 14px;">Opening in SLM TECHNOLOGY…</p>
    <a href="${escapeHtml(targetAbs)}">Click here if not redirected</a>
  </div>
</body>
</html>
`;

    fs.writeFileSync(path.resolve(shareDir, `${id}.html`), html, 'utf8');
  }
}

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
      generateSharePages(appsSrc, outDir);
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
