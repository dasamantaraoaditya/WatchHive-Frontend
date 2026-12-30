import { useEffect } from 'react';

export const SITE_ORIGIN = 'https://www.watchershive.com';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-banner.png`;
export const IOS_APP_ID = '6824903815';
export const IOS_STORE_URL = `https://apps.apple.com/app/watchershive/id${IOS_APP_ID}`;
export const IOS_TESTFLIGHT_URL = 'https://testflight.apple.com/join/XDsKTjPz';
export const ANDROID_PACKAGE = 'com.watchhive.watchhive_mobile';
export const ANDROID_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

export interface SeoConfig {
    title: string;
    description: string;
    canonicalPath: string;
    image?: string;
    imageAlt?: string;
    ogType?: 'website' | 'video.movie' | 'video.tv_show' | 'profile' | 'article';
    noindex?: boolean;
    keywords?: string;
    jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

export function buildCanonicalUrl(path: string): string {
    const cleanPath = (path || '/').split('?')[0].split('#')[0].trim() || '/';
    if (cleanPath === '/' || cleanPath === '/watch-hive' || cleanPath === '/watch-hive/') {
        return `${SITE_ORIGIN}/`;
    }
    const prefixed = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
    return `${SITE_ORIGIN}${prefixed}`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
    if (typeof document === 'undefined') return;
    let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
    if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
    }
    el.setAttribute('content', content);
}

function upsertCanonical(url: string): void {
    if (typeof document === 'undefined') return;
    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
    }
    link.setAttribute('href', url);
}

function upsertJsonLd(jsonLd?: Record<string, unknown> | Record<string, unknown>[]): void {
    if (typeof document === 'undefined') return;
    const id = 'watchhive-route-jsonld';
    const existing = document.getElementById(id);
    if (!jsonLd) {
        if (existing) existing.remove();
        return;
    }
    const script = (existing as HTMLScriptElement | null) || document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(jsonLd);
    if (!existing) {
        document.head.appendChild(script);
    }
}

export function applyRouteSeo(config: SeoConfig): void {
    if (typeof document === 'undefined') return;
    const canonicalUrl = buildCanonicalUrl(config.canonicalPath);
    const image = config.image || DEFAULT_OG_IMAGE;
    const ogType = config.ogType || 'website';
    const robots = config.noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    document.title = config.title;
    upsertCanonical(canonicalUrl);

    upsertMeta('name', 'description', config.description);
    upsertMeta('name', 'robots', robots);
    if (config.keywords) {
        upsertMeta('name', 'keywords', config.keywords);
    }
    upsertMeta('name', 'apple-itunes-app', `app-id=${IOS_APP_ID}, app-argument=${canonicalUrl}`);

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', config.title);
    upsertMeta('property', 'og:description', config.description);
    upsertMeta('property', 'og:image', image);
    upsertMeta('property', 'og:image:alt', config.imageAlt || config.title);
    upsertMeta('property', 'og:site_name', 'WatchersHive');

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', config.title);
    upsertMeta('name', 'twitter:description', config.description);
    upsertMeta('name', 'twitter:image', image);

    upsertMeta('property', 'al:web:url', canonicalUrl);

    upsertJsonLd(config.jsonLd);
}

export function getRouteFallbackSeo(pathname: string): SeoConfig {
    const clean = (pathname || '/').split('?')[0];

    if (clean === '/' || clean === '/watch-hive' || clean === '/watch-hive/') {
        return {
            title: 'WatchersHive — Track Movies, Anime, K-Drama & TV Series',
            description:
                'WatchersHive (WatchHive) is your ad-free social cinema diary. Track movies, TV episodes, anime, and K-dramas, share reviews and ratings, follow the social feed with cinema news, rank lists, and share year-end reviews.',
            canonicalPath: '/',
            noindex: false,
        };
    }

    if (clean === '/watch-hive/support' || clean === '/support') {
        return {
            title: 'Support & Help Center — WatchersHive',
            description: 'Get help, report bugs, download mobile apps, and contact WatchersHive support.',
            canonicalPath: '/watch-hive/support',
            noindex: false,
        };
    }

    if (clean === '/watch-hive/privacy' || clean === '/privacy') {
        return {
            title: 'Privacy Policy — WatchersHive',
            description: 'Learn how WatchersHive protects your watch history, MindLens metrics, and account visibility.',
            canonicalPath: '/watch-hive/privacy',
            noindex: false,
        };
    }

    if (clean === '/watch-hive/terms' || clean === '/terms') {
        return {
            title: 'Terms of Service — WatchersHive',
            description: 'Terms of Service and community rules for WatchersHive on Web, iOS, and Android.',
            canonicalPath: '/watch-hive/terms',
            noindex: false,
        };
    }

    if (clean === '/watch-hive/signup' || clean === '/signup') {
        return {
            title: 'Join WatchersHive — Free Social Movie & TV Tracker',
            description: 'Create your free WatchersHive account to log movies, track episodes, rank lists, and connect with friends.',
            canonicalPath: '/watch-hive/signup',
            noindex: false,
        };
    }

    if (clean === '/watch-hive/login' || clean === '/login') {
        return {
            title: 'Sign In — WatchersHive',
            description: 'Sign in to WatchersHive to sync your watchlist, ratings, and friends activity across devices.',
            canonicalPath: '/watch-hive/login',
            noindex: false,
        };
    }

    if (clean.startsWith('/watch-hive/details/') || clean.startsWith('/details/')) {
        return {
            title: 'Title Details — WatchersHive',
            description: 'Explore movie and series ratings, cast, episodes, and streaming availability on WatchersHive.',
            canonicalPath: clean.startsWith('/watch-hive') ? clean : `/watch-hive${clean}`,
            noindex: false,
        };
    }

    if (clean.startsWith('/watch-hive/profile/') || clean.startsWith('/profile/')) {
        return {
            title: 'Watcher Profile — WatchersHive',
            description: 'Explore watched movies, series, ratings, and ranked stacks on WatchersHive.',
            canonicalPath: clean.startsWith('/watch-hive') ? clean : `/watch-hive${clean}`,
            ogType: 'profile',
            noindex: false,
        };
    }

    if (clean.startsWith('/watch-hive/rankings/') || clean.startsWith('/rankings/')) {
        return {
            title: 'Ranked Stack Leaderboard — WatchersHive',
            description: 'Explore curated film, anime, K-drama, and TV series rankings on WatchersHive.',
            canonicalPath: clean.startsWith('/watch-hive') ? clean : `/watch-hive${clean}`,
            ogType: 'article',
            noindex: false,
        };
    }

    // Authenticated user-only workspaces and account verification views should not be indexed
    const privateTitles: Array<[string, string]> = [
        ['/watch-hive/feed', 'Feed — WatchersHive'],
        ['/watch-hive/entries', 'My Watch Log — WatchersHive'],
        ['/watch-hive/profile', 'My Profile — WatchersHive'],
        ['/watch-hive/search', 'Search & Discover — WatchersHive'],
        ['/watch-hive/mindlens', 'MindLens Analytics — WatchersHive'],
        ['/watch-hive/rankings', 'Cinematic Stacks — WatchersHive'],
        ['/watch-hive/notifications', 'Notifications — WatchersHive'],
        ['/watch-hive/compare', 'Compare Watch History — WatchersHive'],
        ['/watch-hive/year-review', 'Year-End Review — WatchersHive'],
    ];

    const matchedTitle = privateTitles.find(([prefix]) => clean.startsWith(prefix))?.[1] || 'WatchersHive';

    return {
        title: matchedTitle,
        description: 'Social movie, TV, anime, and K-drama tracking on WatchersHive.',
        canonicalPath: clean,
        noindex: true,
    };
}

export function useSeoMeta(config: SeoConfig | null, deps: unknown[] = []): void {
    useEffect(() => {
        if (!config) return;
        applyRouteSeo(config);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}
