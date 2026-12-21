# Project architecture

- Generate the sitemap with `scripts/generate-sitemap.ts` before development and production builds; keep its entries aligned with public routes so GitHub Pages receives the same sitemap as the preview. Omit `lastmod` unless an authoritative page-specific content timestamp exists.
