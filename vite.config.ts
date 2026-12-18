import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { PHOTO_CAPTIONS } from './src/data/captions';
import { GENERATED_MEDIA_LIST } from './src/data/generatedMedia';
import { comparePhotoStems } from './src/utils/photoDiscovery';

type CategorySlug = 'close-focus' | 'outdoor' | 'fantasy';

interface DiscoveredBuildPhoto {
  category: CategorySlug;
  filename: string;
  publicPath: string;
  absoluteUrl: string;
  title: string;
  subtitle: string;
  alt: string;
}

interface StaticRouteEntry {
  slug: 'close-focus' | 'outdoor' | 'fantasy' | 'info';
  canonicalUrl: string;
  title: string;
  description: string;
  pageType: 'CollectionPage' | 'ProfilePage';
  breadcrumbName: string;
  noscriptH1: string;
  noscriptSummary: string;
}

const SITE_ORIGIN = 'https://axxxkxxxa.com';
const BUILD_DATE = new Date().toISOString().slice(0, 10);

const STATIC_SEO_ROUTES: StaticRouteEntry[] = [
  {
    slug: 'close-focus',
    canonicalUrl: `${SITE_ORIGIN}/close-focus`,
    title: 'Close Focus — Still Life & Food Photography | AxxxKxxxA',
    description:
      'Close Focus still life, food, botanical, and abstract macro photography by Karina Aleksandrova (AxxxKxxxA). Archival prints, editorial commissions & licensing worldwide.',
    pageType: 'CollectionPage',
    breadcrumbName: 'Close Focus',
    noscriptH1: 'Close Focus — Still Life, Food & Botanical Photography by Karina Aleksandrova',
    noscriptSummary:
      'Curated still life, food, botanical, and abstract macro studies by Karina Aleksandrova (AxxxKxxxA).',
  },
  {
    slug: 'outdoor',
    canonicalUrl: `${SITE_ORIGIN}/outdoor`,
    title: 'Outdoor — Fine Art & Monochrome Photography | AxxxKxxxA',
    description:
      'Outdoor fine art, architectural geometry, and black-and-white editorial photography by Karina Aleksandrova (AxxxKxxxA). Archival prints & licensing worldwide.',
    pageType: 'CollectionPage',
    breadcrumbName: 'Outdoor',
    noscriptH1: 'Outdoor — Monochrome & Fine Art Photography by Karina Aleksandrova',
    noscriptSummary:
      'Fine art, architectural geometry, and black-and-white street studies by Karina Aleksandrova (AxxxKxxxA).',
  },
  {
    slug: 'fantasy',
    canonicalUrl: `${SITE_ORIGIN}/fantasy`,
    title: 'Fantasy — Conceptual & Surreal Visual Art | AxxxKxxxA',
    description:
      'Conceptual, surreal, and experimental visual art by Karina Aleksandrova (AxxxKxxxA). Featured in PhotoVogue, 1x.com, VSCO, Apple & ZEISS.',
    pageType: 'CollectionPage',
    breadcrumbName: 'Fantasy',
    noscriptH1: 'Fantasy — Conceptual & Surreal Visual Art by Karina Aleksandrova',
    noscriptSummary:
      'Conceptual and surreal visual works pairing camera craft with next-generation technologies.',
  },
  {
    slug: 'info',
    canonicalUrl: `${SITE_ORIGIN}/info`,
    title: 'Info, Recognition & Prints — Karina Aleksandrova (AxxxKxxxA)',
    description:
      'About still life & fine art photographer Karina Aleksandrova (AxxxKxxxA). Featured in PhotoVogue, 1x.com, VSCO, Apple & ZEISS. Worldwide commissions, prints & licensing.',
    pageType: 'ProfilePage',
    breadcrumbName: 'Info',
    noscriptH1: 'About Karina Aleksandrova (AxxxKxxxA) — Biography, Recognition & Contact',
    noscriptSummary:
      'Karina Aleksandrova is a photographer and visual artist working at the intersection of still life, abstract composition, and food imagery. Guided by an acute eye for form, color, and geometry, she strips everyday objects down to their graphic essence—transforming familiar textures into bold, sculptural frames designed to engage the viewer in a tactile dialogue. Unbound by the limits of traditional optics, Karina pairs camera craft with next-generation technologies to realize experimental concepts impossible to capture through a lens alone.',
  },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function discoverBuildPhotos(rootDir: string): Record<CategorySlug, DiscoveredBuildPhoto[]> {
  const categories: CategorySlug[] = ['close-focus', 'outdoor', 'fantasy'];
  const result: Record<CategorySlug, DiscoveredBuildPhoto[]> = {
    'close-focus': [],
    outdoor: [],
    fantasy: [],
  };

  for (const category of categories) {
    const dir = path.resolve(rootDir, 'src/photos', category);
    if (!fs.existsSync(dir)) continue;

    const files = fs
      .readdirSync(dir)
      .filter((f) => /\.(webp|jpe?g|png|avif)$/i.test(f))
      .sort((a, b) => {
        const stemA = a.replace(/\.[^.]+$/, '');
        const stemB = b.replace(/\.[^.]+$/, '');
        return comparePhotoStems(stemA, stemB);
      });

    for (const filename of files) {
      const stem = filename.replace(/\.[^.]+$/, '');
      const meta = PHOTO_CAPTIONS[`${category}/${stem}`];
      const publicPath = `/photos/${filename}`;
      result[category].push({
        category,
        filename,
        publicPath,
        absoluteUrl: `${SITE_ORIGIN}${publicPath}`,
        title: meta?.title ?? stem,
        subtitle: meta?.subtitle ?? '',
        alt:
          meta?.alt ??
          `${stem} — photography by Karina Aleksandrova (AxxxKxxxA)`,
      });
    }
  }

  return result;
}

const GENERATED_MEDIA_BY_KEY = new Map(
  GENERATED_MEDIA_LIST.map((item) => [item.key, item])
);

function buildResponsivePreloadTag(
  photo: DiscoveredBuildPhoto,
  imageSizes: string
): string {
  const stem = photo.filename.replace(/\.[^.]+$/, '');
  const media = GENERATED_MEDIA_BY_KEY.get(`${photo.category}/${stem}`);
  if (media?.avifSrcSet) {
    return `    <link rel="preload" as="image" type="image/avif" imagesrcset="${escapeHtml(media.avifSrcSet)}" imagesizes="${escapeHtml(imageSizes)}" fetchpriority="high" />`;
  }
  const fallbackSrcSet = `/photos/640/${stem}.webp 640w, /photos/1200/${stem}.webp 1200w, /photos/1920/${stem}.webp 1920w`;
  return `    <link rel="preload" as="image" href="${escapeHtml(`/photos/1200/${stem}.webp`)}" imagesrcset="${escapeHtml(fallbackSrcSet)}" imagesizes="${escapeHtml(imageSizes)}" fetchpriority="high" />`;
}

function buildPersonEntity() {
  return {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}/#photographer`,
    name: 'Karina Aleksandrova',
    alternateName: ['AxxxKxxxA', 'axxxkxxxa'],
    jobTitle: 'Still Life, Food & Fine Art Photographer',
    description:
      'Photographer and visual artist working at the intersection of still life, abstract composition, and food imagery. Recognized and featured by 1x.com, VSCO, Apple, PhotoVogue, and ZEISS, with curated pieces collected internationally. Available worldwide for commissions, archival prints, and licensing.',
    url: `${SITE_ORIGIN}/`,
    image: `${SITE_ORIGIN}/og-cover.jpg`,
    email: 'mailto:axxxkxxxa@gmail.com',
    sameAs: [
      'https://www.vogue.com/photovogue/photographers/324255',
      'https://1x.com/nothingpersonal',
      'https://vsco.co/axxxkxxxa/gallery',
      'https://t.me/axxxkxxxa',
    ],
    award: [
      'PhotoVogue — Curated Photographer',
      '1x.com — Curated Photographer',
      'VSCO — Featured Photographer',
      'Featured by Apple',
      'Featured by ZEISS',
    ],
    knowsAbout: [
      'Still Life Photography',
      'Food Photography',
      'Abstract Photography',
      'Fine Art Photography',
      'Editorial Photography',
      'Commercial Product & Packaging Photography',
      'Archival Fine Art Prints',
      'Digital Art Licensing',
    ],
    makesOffer: [
      {
        '@type': 'Offer',
        name: 'Worldwide Photography Commissions',
        description:
          'Remote commercial and editorial still life, food, product, and packaging photography worldwide.',
        areaServed: 'Worldwide',
        url: `${SITE_ORIGIN}/info`,
      },
      {
        '@type': 'Offer',
        name: 'Archival Fine Art Prints & Digital Licensing',
        description:
          'Limited-edition archival fine art prints and high-resolution digital art licensing worldwide.',
        areaServed: 'Worldwide',
        url: `${SITE_ORIGIN}/info`,
      },
    ],
  };
}

function toImageObject(photo: DiscoveredBuildPhoto) {
  return {
    '@type': 'ImageObject',
    name: photo.title,
    contentUrl: photo.absoluteUrl,
    encodingFormat: photo.filename.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
    description: photo.alt,
    creator: { '@id': `${SITE_ORIGIN}/#photographer` },
    copyrightNotice: '© Karina Aleksandrova (AxxxKxxxA)',
    creditText: 'Karina Aleksandrova / AxxxKxxxA',
    acquireLicensePage: `${SITE_ORIGIN}/info`,
    license: `${SITE_ORIGIN}/info`,
  };
}

function buildHomepageJsonLd(allPhotos: DiscoveredBuildPhoto[]): string {
  const payload = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        url: `${SITE_ORIGIN}/`,
        name: 'AxxxKxxxA — Karina Aleksandrova Photography',
        alternateName: 'AxxxKxxxA',
        inLanguage: 'en',
        publisher: { '@id': `${SITE_ORIGIN}/#photographer` },
      },
      buildPersonEntity(),
      {
        '@type': 'ImageGallery',
        '@id': `${SITE_ORIGIN}/#gallery`,
        name: 'AxxxKxxxA — Curated Photography Portfolio by Karina Aleksandrova',
        url: `${SITE_ORIGIN}/`,
        creator: { '@id': `${SITE_ORIGIN}/#photographer` },
        associatedMedia: allPhotos.map(toImageObject),
      },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(payload)}</script>`;
}

function buildRouteJsonLd(
  route: StaticRouteEntry,
  seriesPhotos: DiscoveredBuildPhoto[]
): string {
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: 'AxxxKxxxA — Karina Aleksandrova Photography',
      alternateName: 'AxxxKxxxA',
      inLanguage: 'en',
      publisher: { '@id': `${SITE_ORIGIN}/#photographer` },
    },
    buildPersonEntity(),
    {
      '@type': route.pageType,
      '@id': `${route.canonicalUrl}#webpage`,
      url: route.canonicalUrl,
      name: route.title,
      description: route.description,
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      inLanguage: 'en',
      ...(route.pageType === 'ProfilePage'
        ? { mainEntity: { '@id': `${SITE_ORIGIN}/#photographer` } }
        : {
            about: { '@id': `${SITE_ORIGIN}/#photographer` },
            mainEntity: {
              '@type': 'ImageGallery',
              name: `${route.breadcrumbName} — Karina Aleksandrova (AxxxKxxxA)`,
              url: route.canonicalUrl,
              creator: { '@id': `${SITE_ORIGIN}/#photographer` },
              associatedMedia: seriesPhotos.map(toImageObject),
            },
          }),
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${route.canonicalUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Portfolio', item: `${SITE_ORIGIN}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: route.breadcrumbName,
          item: route.canonicalUrl,
        },
      ],
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
}

function buildSeriesNoscript(
  h1: string,
  summary: string,
  photos: DiscoveredBuildPhoto[]
): string {
  const figures = photos
    .map(
      (p) =>
        `<figure style="margin:24px 0;"><img src="${escapeHtml(p.publicPath)}" alt="${escapeHtml(p.alt)}" loading="lazy" style="max-width:100%;height:auto;" /><figcaption><strong>${escapeHtml(p.title)}</strong>${p.subtitle ? ` — ${escapeHtml(p.subtitle)}` : ''}</figcaption></figure>`
    )
    .join('\n          ');

  return `<noscript>
      <main style="max-width:720px;margin:0 auto;padding:48px 24px;font-family:Georgia,serif;color:#2B2522;background:#F7F4EF;">
        <header>
          <h1>${escapeHtml(h1)}</h1>
          <nav aria-label="Portfolio sections">
            <a href="/">Portfolio</a> ·
            <a href="/close-focus">Close Focus</a> ·
            <a href="/outdoor">Outdoor</a> ·
            <a href="/fantasy">Fantasy</a> ·
            <a href="/info">Info</a>
          </nav>
        </header>
        <section>
          <p>${escapeHtml(summary)}</p>
          ${figures}
          <p>
            Available worldwide for commissions, archival prints &amp; licensing.
            Contact: <a href="mailto:axxxkxxxa@gmail.com">axxxkxxxa@gmail.com</a> ·
            Telegram: <a href="https://t.me/axxxkxxxa">@axxxkxxxa</a>
          </p>
        </section>
      </main>
    </noscript>`;
}

function buildInfoNoscript(route: StaticRouteEntry): string {
  return `<noscript>
      <main style="max-width:720px;margin:0 auto;padding:48px 24px;font-family:Georgia,serif;color:#2B2522;background:#F7F4EF;">
        <header>
          <h1>${escapeHtml(route.noscriptH1)}</h1>
          <nav aria-label="Portfolio sections">
            <a href="/">Portfolio</a> ·
            <a href="/close-focus">Close Focus</a> ·
            <a href="/outdoor">Outdoor</a> ·
            <a href="/fantasy">Fantasy</a> ·
            <a href="/info">Info</a>
          </nav>
        </header>
        <section>
          <p>${escapeHtml(route.noscriptSummary)}</p>
          <h2>Recognition</h2>
          <p>
            <a href="https://1x.com/nothingpersonal">1x.com</a>,
            <a href="https://vsco.co/axxxkxxxa/gallery">VSCO</a>,
            Apple,
            <a href="https://www.vogue.com/photovogue/photographers/324255">PhotoVogue</a>,
            ZEISS. Curated pieces collected internationally.
          </p>
          <h2>Contact</h2>
          <p>
            <a href="mailto:axxxkxxxa@gmail.com">axxxkxxxa@gmail.com</a> ·
            <a href="https://t.me/axxxkxxxa">Telegram @axxxkxxxa</a><br />
            Available worldwide for commissions, archival prints &amp; licensing.
          </p>
        </section>
      </main>
    </noscript>`;
}

function buildSitemapXml(
  photosByCategory: Record<CategorySlug, DiscoveredBuildPhoto[]>
): string {
  const renderImages = (photos: DiscoveredBuildPhoto[]) =>
    photos
      .map(
        (p) =>
          `    <image:image>\n      <image:loc>${escapeXml(p.absoluteUrl)}</image:loc>\n    </image:image>`
      )
      .join('\n');

  const closeFocusImages = renderImages(photosByCategory['close-focus']);
  const outdoorImages = renderImages(photosByCategory.outdoor);
  const fantasyImages = renderImages(photosByCategory.fantasy);

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
>
  <url>
    <loc>${SITE_ORIGIN}/</loc>
    <lastmod>${BUILD_DATE}</lastmod>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/close-focus</loc>
    <lastmod>${BUILD_DATE}</lastmod>
${closeFocusImages}
  </url>
  <url>
    <loc>${SITE_ORIGIN}/outdoor</loc>
    <lastmod>${BUILD_DATE}</lastmod>
${outdoorImages}
  </url>
  <url>
    <loc>${SITE_ORIGIN}/fantasy</loc>
    <lastmod>${BUILD_DATE}</lastmod>
${fantasyImages}
  </url>
  <url>
    <loc>${SITE_ORIGIN}/info</loc>
    <lastmod>${BUILD_DATE}</lastmod>
  </url>
</urlset>
`;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'static-seo-pages-and-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;

          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          // Exclude AI Studio chat upload snapshots from production dist/ builds
          const distChatUploads = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distChatUploads)) {
            fs.rmSync(distChatUploads, { recursive: true, force: true });
          }

          const photosByCategory = discoverBuildPhotos(__dirname);

          const indexHtmlPath = path.resolve(distDir, 'index.html');
          if (!fs.existsSync(indexHtmlPath)) return;

          const rawIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');

          // 1. Enrich root dist/index.html with all Close Focus ImageObjects, triptych cover preloads & noscript
          const closeFocusPhotos = photosByCategory['close-focus'];
          const triptychCoverPhotos = [
            closeFocusPhotos.find((p) => p.filename.startsWith('08-macro-botanical-photography-calendula')) ??
              closeFocusPhotos[0],
            photosByCategory.outdoor.find((p) => p.filename.startsWith('02-black-and-white-street-photography-overhead')) ??
              photosByCategory.outdoor[0],
            photosByCategory.fantasy[0],
          ].filter((p): p is DiscoveredBuildPhoto => Boolean(p));

          let homeHtml = rawIndexHtml
            .replace(
              /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
              buildHomepageJsonLd(closeFocusPhotos)
            )
            .replace(
              /<noscript>[\s\S]*?<\/noscript>/,
              buildSeriesNoscript(
                'Karina Aleksandrova (AxxxKxxxA) — Close Focus Still Life, Food & Fine Art Photographer',
                'Curated still life, food, botanical, and abstract photography by Karina Aleksandrova (AxxxKxxxA).',
                closeFocusPhotos
              )
            );
          if (triptychCoverPhotos.length > 0) {
            const preloadTags = triptychCoverPhotos
              .map((photo) =>
                buildResponsivePreloadTag(photo, '(max-width: 767px) 48vw, 480px')
              )
              .join('\n');
            homeHtml = homeHtml.replace('</head>', `${preloadTags}\n  </head>`);
          }
          fs.writeFileSync(indexHtmlPath, homeHtml, 'utf8');

          // 2. Emit FLAT static files dist/<slug>.html (/close-focus, /outdoor, /fantasy, /info)
          for (const route of STATIC_SEO_ROUTES) {
            const safeTitle = escapeHtml(route.title);
            const safeDesc = escapeHtml(route.description);
            const seriesPhotos =
              route.slug === 'info' ? [] : photosByCategory[route.slug];
            const leadPhoto = seriesPhotos[0];

            let routeHtml = rawIndexHtml
              .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
              .replace(
                /<meta\s+name="description"[\s\S]*?\/>/,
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
                /<meta\s+property="og:description"[\s\S]*?\/>/,
                `<meta property="og:description" content="${safeDesc}" />`
              )
              .replace(
                /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
                `<meta name="twitter:title" content="${safeTitle}" />`
              )
              .replace(
                /<meta\s+name="twitter:description"[\s\S]*?\/>/,
                `<meta name="twitter:description" content="${safeDesc}" />`
              )
              .replace(
                /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
                buildRouteJsonLd(route, seriesPhotos)
              )
              .replace(
                /<noscript>[\s\S]*?<\/noscript>/,
                route.slug === 'info'
                  ? buildInfoNoscript(route)
                  : buildSeriesNoscript(
                      route.noscriptH1,
                      route.noscriptSummary,
                      seriesPhotos
                    )
              );

            if (leadPhoto) {
              routeHtml = routeHtml.replace(
                '</head>',
                `${buildResponsivePreloadTag(leadPhoto, '(max-width: 767px) 82vw, 62vw')}\n  </head>`
              );
            }

            fs.writeFileSync(
              path.resolve(distDir, `${route.slug}.html`),
              routeHtml,
              'utf8'
            );
          }

          // 3. Emit clean 404.html: noindex, follow, no canonical to root, no root JSON-LD
          const notFoundHtml = rawIndexHtml
            .replace(
              /<title>[\s\S]*?<\/title>/,
              '<title>Page Not Found — AxxxKxxxA</title>'
            )
            .replace(
              /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/,
              '<meta name="robots" content="noindex, follow" />'
            )
            .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>\s*/, '')
            .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, '');

          fs.writeFileSync(path.resolve(distDir, '404.html'), notFoundHtml, 'utf8');
          fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '', 'utf8');

          // 4. Emit clean modern sitemap.xml with all 20 permanent /photos/*.webp URLs
          const sitemapXml = buildSitemapXml(photosByCategory);
          fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
          fs.writeFileSync(
            path.resolve(__dirname, 'public/sitemap.xml'),
            sitemapXml,
            'utf8'
          );
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          assetFileNames: (assetInfo) => {
            const candidate = assetInfo.names?.[0] ?? assetInfo.name ?? '';
            if (candidate.endsWith('.webp') && /^\d{2}-/.test(candidate)) {
              return 'photos/[name][extname]';
            }
            return 'assets/[name]-[hash][extname]';
          },
        },
      },
    },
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
