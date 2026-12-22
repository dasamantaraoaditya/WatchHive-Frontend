const PROD_API_URL = 'https://watchhive-api-production.up.railway.app/api/v1';
const STAGING_API_URL = 'https://watchhive-api-staging.up.railway.app/api/v1';
const SITE_ORIGIN = 'https://www.watchershive.com';

const FALLBACK_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_ORIGIN}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/watch-hive</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/watch-hive/support</loc>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/watch-hive/privacy</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/watch-hive/terms</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/watch-hive/signup</loc>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${SITE_ORIGIN}/watch-hive/login</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
</urlset>`;

function resolveApiBase(req) {
    const envUrl = process.env.VITE_API_URL;
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
        return envUrl.replace(/\/$/, '');
    }
    const host = String(req.headers?.host || '').toLowerCase();
    return host.includes('staging') ? STAGING_API_URL : PROD_API_URL;
}

export default async function handler(req, res) {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    try {
        const apiBase = resolveApiBase(req);
        const upstream = await fetch(`${apiBase}/seo/sitemap.xml`, {
            signal: controller.signal,
            headers: { Accept: 'application/xml, text/xml' },
        });
        if (upstream.ok) {
            const xml = await upstream.text();
            if (xml && xml.includes('<urlset')) {
                res.status(200).send(xml);
                return;
            }
        }
    } catch {
        // Non-blocking fallback to static core URLset
    } finally {
        clearTimeout(timer);
    }

    res.status(200).send(FALLBACK_SITEMAP);
}
