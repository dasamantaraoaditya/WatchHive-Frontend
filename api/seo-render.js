const PROD_API_URL = 'https://watchhive-api-production.up.railway.app/api/v1';
const STAGING_API_URL = 'https://watchhive-api-staging.up.railway.app/api/v1';
const SITE_ORIGIN = 'https://www.watchershive.com';
const IOS_APP_ID = '6824903815';
const ANDROID_PACKAGE = 'com.watchhive.watchhive_mobile';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function resolveApiBase(req) {
    const envUrl = process.env.VITE_API_URL;
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
        return envUrl.replace(/\/$/, '');
    }
    const host = String(req.headers?.host || '').toLowerCase();
    return host.includes('staging') ? STAGING_API_URL : PROD_API_URL;
}

function buildFallbackMeta(rawPath) {
    const cleanPath = (rawPath || '/').split('?')[0] || '/';
    const canonicalUrl = cleanPath === '/' || cleanPath === '/watch-hive' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${cleanPath}`;
    return {
        title: 'WatchersHive — Track Movies, Anime, K-Drama & TV Series',
        description:
            'WatchersHive (WatchHive) is your ad-free social cinema diary. Track movies, TV episodes, anime, and K-dramas, share reviews and ratings, follow the social feed with cinema news, rank lists, and share year-end reviews on Web, iOS & Android.',
        canonicalUrl,
        image: `${SITE_ORIGIN}/og-banner.png`,
        imageAlt: 'WatchersHive — Track Movies, Anime, K-Drama & TV Series',
        ogType: 'website',
        noindex: false,
        keywords:
            'WatchersHive, WatchHive, movie tracker, TV show tracker, anime tracker, K-drama tracker, episode tracker, watchlist, MindLens, film diary',
        iosAppArgument: canonicalUrl,
        headline: 'Track Every Frame. Share the Buzz.',
        bodySummary:
            'Log movies, TV series, anime, and K-dramas on Web, iOS, and Android. Curate ranked stacks, explore MindLens insights, and track episodes with friends.',
        jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'WatchersHive',
            alternateName: ['WatchHive', 'Watchers Hive'],
            applicationCategory: 'EntertainmentApplication',
            operatingSystem: 'Web, iOS, Android',
            url: SITE_ORIGIN,
            downloadUrl: [
                `https://apps.apple.com/app/watchershive/id${IOS_APP_ID}`,
                `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`,
            ],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
    };
}

export default async function handler(req, res) {
    const rawPath = typeof req.query?.path === 'string' ? req.query.path : '/';
    const normalizedInput = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;

    let meta = buildFallbackMeta(normalizedInput);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    try {
        const apiBase = resolveApiBase(req);
        const upstream = await fetch(`${apiBase}/seo/metadata?path=${encodeURIComponent(normalizedInput)}`, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        });
        if (upstream.ok) {
            const payload = await upstream.json();
            if (payload && payload.title) {
                meta = { ...meta, ...payload };
            }
        }
    } catch {
        // Use resilient fallback metadata if backend is cold or unavailable
    } finally {
        clearTimeout(timer);
    }

    const robotsDirective = meta.noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    const serializedJsonLd = JSON.stringify(meta.jsonLd || {}).replace(/</g, '\\u003c');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(meta.title)}</title>
  <meta name="description" content="${escapeHtml(meta.description)}" />
  <meta name="keywords" content="${escapeHtml(meta.keywords)}" />
  <meta name="robots" content="${robotsDirective}" />
  <meta name="theme-color" content="#ffb700" />
  <link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />

  <meta property="og:type" content="${escapeHtml(meta.ogType || 'website')}" />
  <meta property="og:site_name" content="WatchersHive" />
  <meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(meta.title)}" />
  <meta property="og:description" content="${escapeHtml(meta.description)}" />
  <meta property="og:image" content="${escapeHtml(meta.image)}" />
  <meta property="og:image:alt" content="${escapeHtml(meta.imageAlt || meta.title)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="${escapeHtml(meta.canonicalUrl)}" />
  <meta name="twitter:title" content="${escapeHtml(meta.title)}" />
  <meta name="twitter:description" content="${escapeHtml(meta.description)}" />
  <meta name="twitter:image" content="${escapeHtml(meta.image)}" />

  <meta name="apple-itunes-app" content="app-id=${IOS_APP_ID}, app-argument=${escapeHtml(meta.iosAppArgument || meta.canonicalUrl)}" />
  <meta property="al:ios:url" content="watchershive://${escapeHtml((normalizedInput || '/').replace(/^\/+/, ''))}" />
  <meta property="al:ios:app_store_id" content="${IOS_APP_ID}" />
  <meta property="al:ios:app_name" content="WatchersHive" />
  <meta property="al:android:url" content="watchershive://${escapeHtml((normalizedInput || '/').replace(/^\/+/, ''))}" />
  <meta property="al:android:package" content="${ANDROID_PACKAGE}" />
  <meta property="al:android:app_name" content="WatchersHive" />
  <meta property="al:web:url" content="${escapeHtml(meta.canonicalUrl)}" />

  <script type="application/ld+json">${serializedJsonLd}</script>
</head>
<body style="background:#FFF9F0;color:#2D2926;font-family:Inter,system-ui,-apple-system,sans-serif;max-width:760px;margin:40px auto;padding:24px;">
  <header>
    <p style="font-weight:800;color:#995700;letter-spacing:0.08em;text-transform:uppercase;font-size:12px;">WatchersHive (WatchHive)</p>
    <h1>${escapeHtml(meta.headline || meta.title)}</h1>
  </header>
  <main>
    <p>${escapeHtml(meta.bodySummary || meta.description)}</p>
    <p>
      <a href="${SITE_ORIGIN}/">Home</a> ·
      <a href="${SITE_ORIGIN}/watch-hive/signup">Join WatchersHive Free</a> ·
      <a href="${SITE_ORIGIN}/watch-hive/support">Support</a> ·
      <a href="https://apps.apple.com/app/watchershive/id${IOS_APP_ID}">Download on Apple App Store</a> ·
      <a href="https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}">Get it on Google Play</a>
    </p>
  </main>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600');
    res.status(200).send(html);
}
