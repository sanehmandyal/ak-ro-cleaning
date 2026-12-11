import Service from '../models/Service.js';
import { asyncHandler } from '../utils/helpers.js';

const DEFAULT_SITE_URL = 'https://www.aquaakenterprises.com';
const siteUrl = () => (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '');

const escapeXml = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export const sitemap = asyncHandler(async (_req, res) => {
  const base = siteUrl();
  const services = await Service.find({ isAvailable: true }).select('slug updatedAt');
  const staticPages = [
    '',
    '/about',
    '/services',
    '/water-tank-cleaning',
    '/ro-water-purifier-cleaning',
    '/bathroom-kitchen-cleaning',
    '/glass-window-cleaning',
    '/gallery',
    '/contact',
    '/booking',
    '/locations',
    '/locations/lucknow',
    '/locations/noida',
    '/locations/delhi',
    '/locations/gurgaon',
    '/locations/ghaziabad',
    '/locations/bengaluru',
  ];
  const nowIso = new Date().toISOString();
  const urls = [
    ...staticPages.map((p) => ({ loc: `${base}${p || '/'}`, lastmod: nowIso, priority: p === '' ? '1.0' : '0.8' })),
    ...services.map((s) => ({
      loc: `${base}/services/${s.slug}`,
      lastmod: (s.updatedAt || new Date()).toISOString(),
      priority: '0.9',
    })),
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`)
      .join('\n') +
    '\n</urlset>';
  res.type('application/xml').send(xml);
});

export const robots = (_req, res) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${siteUrl()}/sitemap.xml\n`
  );
};
