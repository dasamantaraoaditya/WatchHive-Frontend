import { describe, it, expect, beforeEach } from 'vitest';
import {
    applyRouteSeo,
    buildCanonicalUrl,
    getRouteFallbackSeo,
    SITE_ORIGIN,
    IOS_APP_ID,
} from './seo';

describe('SEO utility helpers', () => {
    beforeEach(() => {
        document.head.innerHTML = '';
        document.title = '';
    });

    it('normalizes canonical URLs for root and subpaths', () => {
        expect(buildCanonicalUrl('/')).toBe(`${SITE_ORIGIN}/`);
        expect(buildCanonicalUrl('/watch-hive')).toBe(`${SITE_ORIGIN}/`);
        expect(buildCanonicalUrl('/watch-hive/support?foo=1')).toBe(`${SITE_ORIGIN}/watch-hive/support`);
    });

    it('updates title, canonical link, robots, smart banner, and JSON-LD script in DOM', () => {
        applyRouteSeo({
            title: 'Interstellar (2014) — Ratings & Where to Watch | WatchersHive',
            description: 'Sci-fi masterpiece tracked on WatchersHive.',
            canonicalPath: '/watch-hive/details/movie/157336',
            image: 'https://image.tmdb.org/t/p/w1280/poster.jpg',
            ogType: 'video.movie',
            noindex: false,
            jsonLd: { '@context': 'https://schema.org', '@type': 'Movie', name: 'Interstellar' },
        });

        expect(document.title).toContain('Interstellar (2014)');
        expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
            `${SITE_ORIGIN}/watch-hive/details/movie/157336`
        );
        expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('index, follow');
        expect(document.head.querySelector('meta[name="apple-itunes-app"]')?.getAttribute('content')).toBe(
            `app-id=${IOS_APP_ID}, app-argument=${SITE_ORIGIN}/watch-hive/details/movie/157336`
        );
        expect(document.getElementById('watchhive-route-jsonld')?.textContent).toContain('Interstellar');
    });

    it('marks authenticated routes noindex while keeping public routes indexable', () => {
        expect(getRouteFallbackSeo('/watch-hive/feed').noindex).toBe(true);
        expect(getRouteFallbackSeo('/watch-hive/entries').noindex).toBe(true);
        expect(getRouteFallbackSeo('/watch-hive/support').noindex).toBe(false);
        expect(getRouteFallbackSeo('/watch-hive/details/movie/550').noindex).toBe(false);
    });
});
