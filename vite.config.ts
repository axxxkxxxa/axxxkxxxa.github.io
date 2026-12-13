import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

interface StaticRouteEntry {
  slug: string;
  canonicalUrl: string;
  title: string;
  description: string;
}

const STATIC_SEO_ROUTES: StaticRouteEntry[] = [
  {
    slug: 'close-focus',
    canonicalUrl: 'https://axxxkxxxa.com/close-focus',
    title: 'Close Focus — Still Life & Food Photography | AxxxKxxxA',
    description:
      'Close Focus still life, food, botanical, and abstract photography by Karina Aleksandrova (AxxxKxxxA). Commercial product shoots, fine art prints & interior art licensing.',
  },
  {
    slug: 'outdoor',
    canonicalUrl: 'https://axxxkxxxa.com/outdoor',
    title: 'Outdoor — Fine Art & Monochrome Photography | AxxxKxxxA',
    description:
      'Outdoor fine art, architectural abstract, and black-and-white editorial photography by Karina Aleksandrova (AxxxKxxxA). Archival prints & digital licensing worldwide.',
  },
  {
    slug: 'fantasy',
    canonicalUrl: 'https://axxxkxxxa.com/fantasy',
    title: 'Fantasy — Conceptual & Surreal Fine Art | AxxxKxxxA',
    description:
      'Conceptual, surreal, and editorial fine art photography by award-winning artist Karina Aleksandrova (AxxxKxxxA). Published in Vogue, 1x.com, 35AWARDS & VSCO.',
  },
  {
    slug: 'info',
    canonicalUrl: 'https://axxxkxxxa.com/info',
    title: 'Info & Prints — Karina Aleksandrova (AxxxKxxxA)',
    description:
      'About award-winning photographer Karina Aleksandrova (AxxxKxxxA). Remote still life, food & packaging shoots, plus fine art prints & digital art for luxury interiors.',
  },
];

function escapeHtmlAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds, and emits route-specific static HTML files
      // (/close-focus, /outdoor, /fantasy, /info) for instant SEO indexing.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          // Exclude AI Studio chat upload snapshots from production dist/ builds
          const distChatUploads = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distChatUploads)) {
            fs.rmSync(distChatUploads, {recursive: true, force: true});
          }

          const indexHtmlPath = path.resolve(distDir, 'index.html');
          if (fs.existsSync(indexHtmlPath)) {
            const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');
            for (const route of STATIC_SEO_ROUTES) {
              const safeTitle = escapeHtmlAttr(route.title);
              const safeDesc = escapeHtmlAttr(route.description);
              const routeHtml = baseHtml
                .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
                .replace(
                  /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
                  `<meta name="description" content="${safeDesc}" />`
                )
                .replace(
                  /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
                  `<link rel="canonical" href="${route.canonicalUrl}" />`
                )
                .replace(
                  /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
                  `<meta property="og:url" content="${route.canonicalUrl}" />`
                )
                .replace(
                  /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
                  `<meta property="og:title" content="${safeTitle}" />`
                )
                .replace(
                  /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
                  `<meta property="og:description" content="${safeDesc}" />`
                )
                .replace(
                  /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
                  `<meta name="twitter:title" content="${safeTitle}" />`
                )
                .replace(
                  /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
                  `<meta name="twitter:description" content="${safeDesc}" />`
                );

              const routeDir = path.resolve(distDir, route.slug);
              fs.mkdirSync(routeDir, {recursive: true});
              fs.writeFileSync(path.resolve(routeDir, 'index.html'), routeHtml, 'utf8');
            }
            // GitHub Pages SPA fallback + disable Jekyll underscore filtering
            fs.writeFileSync(path.resolve(distDir, '404.html'), baseHtml, 'utf8');
            fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '', 'utf8');
          }
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
